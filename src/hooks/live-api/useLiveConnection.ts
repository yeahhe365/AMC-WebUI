import { useState, useRef, useCallback, useEffect, type MutableRefObject } from 'react';
import type { LiveServerMessage, Part, Session as LiveSession, Tool } from '@google/genai';
import { float32ToPCM16Base64 } from '@/features/audio/audioProcessing';
import { getLiveApiClient, LiveApiAuthConfigurationError } from '@/services/api/liveApiAuth';
import { connectLiveSocket } from '@/services/api/liveSocket';
import { logService } from '@/services/logService';
import type { AppSettings, LiveTranscriptHandler } from '@/types';
import { LiveMicrophoneError, type LiveErrorState } from '@/utils/live-api/liveErrorState';
import { useStateWithRef } from '@/hooks/core/useStateWithRef';
import type { LiveConfig } from './useLiveConfig';
import { isGemini38LiveModel, isLiveTranslateModel, isModernGeminiLiveModel } from '@/utils/model/modelCapabilities';

const MAX_RECONNECT_RETRIES = 5;
const RECONNECT_BASE_DELAY_MS = 1000;
const SETUP_TIMEOUT_MS = 15000;

type ConnectionAttempt = {
  controller: AbortController;
  result?: Promise<boolean>;
  socketClosed?: boolean;
};

type LiveRealtimeInput = Parameters<LiveSession['sendRealtimeInput']>[0];

const toLiveRealtimeInput = (part: Part): LiveRealtimeInput | null => {
  if (typeof part.text === 'string' && Object.keys(part).every((key) => key === 'text')) {
    return { text: part.text };
  }

  const inlineData = part.inlineData;
  if (!inlineData?.data || !inlineData.mimeType) {
    return null;
  }

  const mimeType = inlineData.mimeType.toLowerCase();
  if (mimeType === 'image/jpeg' || mimeType === 'image/png') {
    return {
      video: {
        mimeType: inlineData.mimeType,
        data: inlineData.data,
      },
    };
  }

  if (mimeType.startsWith('audio/pcm')) {
    return {
      audio: {
        mimeType: inlineData.mimeType,
        data: inlineData.data,
      },
    };
  }

  return null;
};

interface UseLiveConnectionProps {
  appSettings: AppSettings;
  modelId: string;
  liveConfig: unknown;
  liveApiKeyForConnection?: string | null;
  tools: Tool[];
  initializeAudio: (
    onAudioData: (data: Float32Array) => void,
    onSpeechEnd?: () => void,
    signal?: AbortSignal,
  ) => Promise<void | { outputAudioContext: AudioContext; inputAudioContext: AudioContext }>;
  cleanupAudio: () => void;
  clearBufferedAudio?: () => void;
  stopVideo: () => void;
  handleMessage: (message: LiveServerMessage) => void;
  onClose?: () => void;
  onTranscript?: LiveTranscriptHandler;
  setSessionHandle: (handle: string | null) => void;
  sessionHandleRef: MutableRefObject<string | null>;
  sessionRef: MutableRefObject<Promise<LiveSession> | null>;
}

export const useLiveConnection = ({
  appSettings,
  modelId,
  liveConfig,
  liveApiKeyForConnection,
  tools,
  initializeAudio,
  cleanupAudio,
  clearBufferedAudio,
  stopVideo,
  handleMessage,
  onClose,
  onTranscript,
  setSessionHandle,
  sessionHandleRef,
  sessionRef,
}: UseLiveConnectionProps) => {
  const [isConnected, setIsConnected, isConnectedRef] = useStateWithRef(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [errorState, setErrorState] = useState<LiveErrorState | null>(null);
  const [isReconnecting, setIsReconnecting, isReconnectingRef] = useStateWithRef(false);

  const isProactiveReconnectRef = useRef(false);
  const disconnectRef = useRef<() => void>(() => {});
  const attemptRef = useRef<ConnectionAttempt | null>(null);
  const retryCountRef = useRef(0);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectRef = useRef<() => Promise<boolean>>(async () => false);

  const resetAudioState = useCallback(() => {
    clearBufferedAudio?.();
    cleanupAudio();
  }, [clearBufferedAudio, cleanupAudio]);

  const setTranslationError = useCallback((key: string, values?: Record<string, string | number>) => {
    setErrorState({ kind: 'translation', key, values });
  }, []);

  const setRawError = useCallback((message: string) => {
    setErrorState({ kind: 'raw', message });
  }, []);

  const triggerReconnect = useCallback(
    (finalError = 'liveStatusConnectionLostRetryFailed') => {
      if (reconnectTimeoutRef.current) {
        return;
      }

      resetAudioState();

      if (retryCountRef.current >= MAX_RECONNECT_RETRIES) {
        logService.error('Max reconnection attempts reached.');
        setTranslationError(finalError);
        setIsReconnecting(false);
        setIsConnected(false);

        stopVideo();
        return;
      }

      setIsReconnecting(true);
      // Exponential backoff: 1s, 2s, 4s, 8s, 16s... cap at 30s
      const delay = Math.min(30000, RECONNECT_BASE_DELAY_MS * Math.pow(2, retryCountRef.current));

      const attempt = retryCountRef.current + 1;
      logService.warn(
        `Live API disconnected. Reconnecting in ${delay}ms... (Attempt ${attempt}/${MAX_RECONNECT_RETRIES})`,
      );
      setTranslationError('liveStatusReconnectingAttempt', {
        attempt,
        maxRetries: MAX_RECONNECT_RETRIES,
      });

      reconnectTimeoutRef.current = setTimeout(() => {
        reconnectTimeoutRef.current = null;
        retryCountRef.current++;
        connectRef.current();
      }, delay);
    },
    [resetAudioState, setIsConnected, setIsReconnecting, stopVideo, setTranslationError],
  );

  const handleGoAway = useCallback(
    (goAway?: { timeLeft?: string }) => {
      if (isProactiveReconnectRef.current || !sessionHandleRef.current || !sessionRef.current) {
        return;
      }

      logService.info('Live API GoAway received', goAway ?? {});
      isProactiveReconnectRef.current = true;
      setIsReconnecting(true);
      setTranslationError('liveStatusRefreshing');

      void sessionRef.current.then((session) => session.close()).catch(() => {});
    },
    [sessionHandleRef, sessionRef, setIsReconnecting, setTranslationError],
  );

  const handleMessageRef = useRef(handleMessage);
  useEffect(() => {
    handleMessageRef.current = handleMessage;
  }, [handleMessage]);

  const lastContextRef = useRef<{ session: Promise<LiveSession>; instruction: string; tools: string } | null>(null);
  const preamble = (liveConfig ?? {}) as Partial<Pick<LiveConfig, 'systemInstruction' | 'tools'>>;
  const instructionJson = JSON.stringify(preamble.systemInstruction ?? { parts: [{ text: '' }] });
  const toolsJson = JSON.stringify(preamble.tools ?? []);

  const endAttempt = useCallback(
    (attempt: ConnectionAttempt, reason?: Error) => {
      attemptRef.current = null;
      const session = sessionRef.current;
      sessionRef.current = null;
      lastContextRef.current = null;
      attempt.controller.abort(reason);
      // Also handle SDK versions or test clients without an accessible factory.
      if (!attempt.socketClosed) void session?.then((connectedSession) => connectedSession.close()).catch(() => {});
    },
    [sessionRef],
  );

  const connect = useCallback((): Promise<boolean> => {
    if (isConnectedRef.current) return Promise.resolve(true);
    if (attemptRef.current?.result) return attemptRef.current.result;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    const reconnecting = isReconnectingRef.current;
    if (!reconnecting) retryCountRef.current = 0;
    setErrorState(null);
    setIsConnecting(true);
    isProactiveReconnectRef.current = false;
    const attempt: ConnectionAttempt = { controller: new AbortController() };
    attemptRef.current = attempt;
    const { signal } = attempt.controller;
    const isCurrent = () => attemptRef.current === attempt;
    const timeoutError = new Error('Live API setup timed out');
    const onSocketEnd = (error: Error) => {
      if (!isCurrent()) return;
      if (!isConnectedRef.current) {
        attempt.controller.abort(error);
        return;
      }
      endAttempt(attempt, error);
      setIsConnected(false);
      onTranscript?.('', 'user', true);
      onTranscript?.('', 'model', true);
      if (isProactiveReconnectRef.current) {
        resetAudioState();
        void connectRef.current();
      } else {
        triggerReconnect();
      }
    };

    const start = async () => {
      const cancelled = new Promise<never>((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const ai = await Promise.race([getLiveApiClient(appSettings, undefined, liveApiKeyForConnection), cancelled]);
        signal.throwIfAborted();
        const sendAudioInput = (input: LiveRealtimeInput) => {
          if (!isCurrent() || !isConnectedRef.current) return;
          void sessionRef.current
            ?.then((session) => {
              if (isCurrent()) session.sendRealtimeInput(input);
            })
            .catch((error) => logService.warn('Failed to send Live audio input', error));
        };
        await Promise.race([
          initializeAudio(
            (pcmData) => {
              if (!isCurrent() || !isConnectedRef.current) return;
              sendAudioInput({ audio: { mimeType: 'audio/pcm;rate=16000', data: float32ToPCM16Base64(pcmData) } });
            },
            () => {
              if (!isLiveTranslateModel(modelId)) sendAudioInput({ audioStreamEnd: true });
            },
            signal,
          ),
          cancelled,
        ]);
        signal.throwIfAborted();

        let resolveSetup: () => void;
        const setup = new Promise<void>((resolve) => {
          resolveSetup = resolve;
        });
        timer = setTimeout(() => attempt.controller.abort(timeoutError), SETUP_TIMEOUT_MS);
        const session = connectLiveSocket(
          ai,
          {
            model: modelId,
            config: liveConfig as Parameters<typeof ai.live.connect>[0]['config'],
            callbacks: {
              onopen: () => {
                if (isCurrent()) {
                  logService.info('Live API connected', { tools: tools.length, resumed: !!sessionHandleRef.current });
                }
              },
              onmessage: (message) => {
                if (!isCurrent() || signal.aborted) return;
                if (message.setupComplete) resolveSetup();
                handleMessageRef.current(message);
              },
              onclose: (event) => {
                attempt.socketClosed = true;
                logService.info('Live API closed', event);
                onSocketEnd(new Error('Live API connection closed'));
              },
              onerror: (error) => {
                logService.error('Live API error', error);
                if (!isProactiveReconnectRef.current) onSocketEnd(new Error('Live API connection error'));
              },
            },
          },
          signal,
        );
        sessionRef.current = session;
        lastContextRef.current = { session, instruction: instructionJson, tools: toolsJson };
        await Promise.race([Promise.all([session, setup]), cancelled]);
        signal.throwIfAborted();

        retryCountRef.current = 0;
        setIsConnected(true);
        setIsReconnecting(false);
        setErrorState(null);
        return true;
      } catch (error) {
        if (!isCurrent()) return false;
        endAttempt(attempt);
        logService.error('Failed to connect to Live API', error);

        const isAuthError =
          error instanceof LiveApiAuthConfigurationError ||
          (error instanceof Error && error.name === 'LiveApiAuthConfigurationError');
        if (error instanceof LiveMicrophoneError || isAuthError || (error === timeoutError && !reconnecting)) {
          setIsReconnecting(false);
          resetAudioState();
          stopVideo();
          if (error instanceof LiveMicrophoneError) setTranslationError(error.key);
          else if (error === timeoutError) setTranslationError('liveStatusSetupTimeout');
          else if ((error as LiveApiAuthConfigurationError).code === 'MISSING_API_KEY')
            setTranslationError('liveStatusMissingApiKey');
          else if (error instanceof Error && error.message) setRawError(error.message);
          else setTranslationError('liveStatusFailedToStart');
        } else {
          triggerReconnect(error === timeoutError ? 'liveStatusSetupTimeout' : undefined);
        }
        return false;
      } finally {
        clearTimeout(timer);
        if (isCurrent() || !attemptRef.current) setIsConnecting(false);
      }
    };
    attempt.result = start();
    return attempt.result;
  }, [
    appSettings,
    instructionJson,
    toolsJson,
    modelId,
    onTranscript,
    initializeAudio,
    resetAudioState,
    stopVideo,
    triggerReconnect,
    liveConfig,
    liveApiKeyForConnection,
    tools,
    sessionRef,
    sessionHandleRef,
    setIsConnected,
    setIsReconnecting,
    isConnectedRef,
    isReconnectingRef,
    endAttempt,
    setRawError,
    setTranslationError,
  ]);

  const sendText = useCallback(
    async (text: string): Promise<boolean> => {
      if (!sessionRef.current || !isConnectedRef.current) return false;
      try {
        const session = await sessionRef.current;
        if (!isConnectedRef.current) return false;
        session.sendRealtimeInput({ text });
        logService.info('Sent text to Live API', { textLength: text.length });
        return true;
      } catch (sendTextError) {
        logService.error('Failed to send text to Live API', sendTextError);
        return false;
      }
    },
    [isConnectedRef, sessionRef],
  );

  const sendContent = useCallback(
    async (parts: Part[]): Promise<boolean> => {
      if (!sessionRef.current || !isConnectedRef.current || parts.length === 0) return false;
      try {
        const session = await sessionRef.current;
        if (!isConnectedRef.current) return false;
        if (isGemini38LiveModel(modelId) || isModernGeminiLiveModel(modelId)) {
          const realtimeInputs: LiveRealtimeInput[] = [];

          for (const part of parts) {
            const realtimeInput = toLiveRealtimeInput(part);
            if (!realtimeInput) {
              logService.warn('Gemini Live content cannot be represented as realtime input.', {
                partCount: parts.length,
              });
              return false;
            }
            realtimeInputs.push(realtimeInput);
          }

          realtimeInputs.forEach((realtimeInput) => session.sendRealtimeInput(realtimeInput));
          logService.info('Sent realtime content to Gemini Live', { partCount: parts.length });
          return true;
        }

        session.sendClientContent({
          turns: {
            role: 'user',
            parts,
          },
          turnComplete: true,
        });
        logService.info('Sent client content to Live API', { partCount: parts.length });
        return true;
      } catch (sendContentError) {
        logService.error('Failed to send client content to Live API', sendContentError);
        return false;
      }
    },
    [isConnectedRef, modelId, sessionRef],
  );

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    const attempt = attemptRef.current;
    if (attempt) {
      endAttempt(attempt);
    } else {
      const session = sessionRef.current;
      sessionRef.current = null;
      void session?.then((connectedSession) => connectedSession.close()).catch(() => {});
    }
    if (isConnectedRef.current) {
      onTranscript?.('', 'user', true);
      onTranscript?.('', 'model', true);
    }

    resetAudioState();
    stopVideo();

    setIsConnecting(false);
    setIsConnected(false);
    setIsReconnecting(false);
    setErrorState(null);
    // Manual disconnects should not resume the previous Live API session handle.
    setSessionHandle(null);
    sessionHandleRef.current = null;

    onClose?.();
  }, [
    onClose,
    onTranscript,
    resetAudioState,
    stopVideo,
    isConnectedRef,
    setIsConnected,
    setIsReconnecting,
    setSessionHandle,
    sessionHandleRef,
    sessionRef,
    endAttempt,
  ]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    disconnectRef.current = disconnect;
  }, [disconnect]);

  useEffect(() => {
    const session = sessionRef.current;
    if (!isModernGeminiLiveModel(modelId) || !isConnected || !session) return;
    const previous = lastContextRef.current;
    const next = { session, instruction: instructionJson, tools: toolsJson };
    lastContextRef.current = next;
    if (!previous || previous.session !== session) return;

    const contextUpdate = {
      ...(previous.instruction !== instructionJson ? { systemInstruction: JSON.parse(instructionJson) } : {}),
      ...(previous.tools !== toolsJson ? { tools: { tools: JSON.parse(toolsJson) } } : {}),
    };
    if (!Object.keys(contextUpdate).length) return;
    void session
      .then((connectedSession) => {
        if (sessionRef.current !== session || !isConnectedRef.current) return;
        // The installed SDK exposes the socket but predates sendContextUpdate.
        connectedSession.conn.send(JSON.stringify({ contextUpdate }));
      })
      .catch((error) => logService.error('Failed to update Gemini Live session context', error));
  }, [modelId, isConnected, isConnectedRef, sessionRef, instructionJson, toolsJson]);

  const disconnectOnUnmount = useCallback(() => {
    if (attemptRef.current || reconnectTimeoutRef.current) {
      disconnectRef.current();
    }
  }, []);

  useEffect(() => {
    return disconnectOnUnmount;
  }, [disconnectOnUnmount]);

  const signalActivityStart = useCallback(() => {
    if (!isConnectedRef.current || !sessionRef.current) return;
    sessionRef.current.then((session) => {
      try {
        session.sendRealtimeInput({ activityStart: {} });
      } catch {
        // Ignore
      }
    });
  }, [isConnectedRef, sessionRef]);

  const signalActivityEnd = useCallback(() => {
    if (!isConnectedRef.current || !sessionRef.current) return;
    sessionRef.current.then((session) => {
      try {
        session.sendRealtimeInput({ activityEnd: {} });
      } catch {
        // Ignore
      }
    });
  }, [isConnectedRef, sessionRef]);

  const sendAudioStreamEnd = useCallback(() => {
    if (!isConnectedRef.current || !sessionRef.current) return;
    sessionRef.current.then((session) => {
      try {
        session.sendRealtimeInput({ audioStreamEnd: true });
      } catch {
        // Ignore
      }
    });
  }, [isConnectedRef, sessionRef]);

  return {
    isConnected,
    isConnecting,
    isReconnecting,
    errorState,
    connect,
    handleGoAway,
    disconnect,
    sendText,
    sendContent,
    signalActivityStart,
    signalActivityEnd,
    sendAudioStreamEnd,
  };
};
