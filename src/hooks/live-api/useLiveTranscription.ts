import { useState, useRef, useCallback, useEffect } from 'react';
import {
  AudioTranscriptionConfigMode,
  Modality,
  type Session as LiveSession,
  type LiveServerMessage,
  type LiveConnectConfig,
} from '@google/genai';
import { DEFAULT_LIVE_TRANSCRIPTION_MODEL_ID } from '@/constants/modelConfiguration';
import { getLiveApiClient } from '@/services/api/liveApiAuth';
import { connectLiveSocket } from '@/services/api/liveSocket';
import { getLiveApiKey } from '@/utils/api/apiKeySelection';
import { audioWorkletCode } from '@/features/audio/audioWorklet';
import { float32ToPCM16Base64 } from '@/features/audio/audioProcessing';
import { createManagedObjectUrl, releaseManagedObjectUrl } from '@/services/objectUrlManager';
import { logService } from '@/services/logService';
import type { AppSettings } from '@/types';
import { toError } from '@/utils/errorMessage';
import { normalizeModelId } from '@/utils/model/modelId';
import { useStateWithRef } from '@/hooks/core/useStateWithRef';

const FINAL_TRANSCRIPT_TIMEOUT_MS = 2_000;

export interface LiveTranscriptionOptions {
  modelId?: string;
  mode?: 'SMART' | 'VERBATIM';
  languageCodes?: string[];
  customVocabulary?: string[];
  onInterimTranscript?: (text: string) => void;
  onFinalTranscript?: (text: string) => void;
  onError?: (error: Error) => void;
}

export interface UseLiveTranscriptionProps {
  appSettings: AppSettings;
  apiKey?: string | null;
  options?: LiveTranscriptionOptions;
}

export const useLiveTranscription = ({ appSettings, apiKey, options }: UseLiveTranscriptionProps) => {
  const [isListening, setIsListening, isListeningRef] = useStateWithRef(false);
  const [interimText, setInterimText] = useState('');
  const [finalText, setFinalText] = useState('');
  const [volume, setVolume] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<LiveSession | null>(null);
  const connectionRef = useRef<AbortController | null>(null);
  const finishTranscriptRef = useRef<(() => void) | null>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<AudioWorkletNode | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const accumulatedFinalRef = useRef('');

  const cleanupAudio = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.port.onmessage = null;
        processorRef.current.port.close();
      } catch {
        // Ignore
      }
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (inputSourceRef.current) {
      try {
        inputSourceRef.current.disconnect();
      } catch {
        // Ignore
      }
      inputSourceRef.current = null;
    }

    if (inputContextRef.current) {
      inputContextRef.current.close().catch(() => {});
      inputContextRef.current = null;
    }

    setVolume(0);
  }, []);

  const handleServerMessage = useCallback(
    (message: LiveServerMessage, replacesTranscript: boolean) => {
      const content = message.serverContent;
      if (!content) return;

      const partial =
        content.interimInputTranscription?.text ??
        (content.inputTranscription?.finished === false ? content.inputTranscription.text : undefined);
      if (partial !== undefined) {
        setInterimText(partial);
        options?.onInterimTranscript?.(partial);
      }

      const transcript = content.inputTranscription;
      if (!transcript || transcript.finished === false) return;

      const committed = transcript.text ?? '';
      if (replacesTranscript) {
        // Smart mode returns the entire edited document after each turn, including empty edits.
        accumulatedFinalRef.current = committed;
      } else if (committed) {
        accumulatedFinalRef.current = [accumulatedFinalRef.current, committed].filter(Boolean).join(' ');
      }
      setFinalText(accumulatedFinalRef.current);
      setInterimText('');
      options?.onFinalTranscript?.(committed);
      finishTranscriptRef.current?.();
    },
    [options],
  );

  const closeConnection = useCallback(() => {
    const connection = connectionRef.current;
    connectionRef.current = null;
    const session = sessionRef.current;
    sessionRef.current = null;
    setIsListening(false);
    finishTranscriptRef.current?.();
    connection?.abort();
    session?.close();
    cleanupAudio();
  }, [cleanupAudio, setIsListening]);

  const stopListening = useCallback(async (): Promise<string> => {
    const connection = connectionRef.current;
    const session = sessionRef.current;
    if (!session) {
      closeConnection();
      return accumulatedFinalRef.current;
    }

    setIsListening(false);
    cleanupAudio();
    // Let the server finish the last utterance before closing the WebSocket.
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        finishTranscriptRef.current = null;
        resolve();
      };
      const timer = setTimeout(finish, FINAL_TRANSCRIPT_TIMEOUT_MS);
      finishTranscriptRef.current = finish;
      try {
        session.sendRealtimeInput({ audioStreamEnd: true });
      } catch {
        finish();
      }
    });
    if (connectionRef.current !== connection) return '';
    const transcript = accumulatedFinalRef.current;
    closeConnection();
    return transcript;
  }, [cleanupAudio, closeConnection, setIsListening]);

  const cancelListening = useCallback(() => {
    closeConnection();
    setInterimText('');
    setFinalText('');
    accumulatedFinalRef.current = '';
  }, [closeConnection]);

  const startListening = useCallback(
    async (mode = options?.mode ?? 'SMART'): Promise<boolean> => {
      cancelListening();
      setError(null);
      const connection = new AbortController();
      const { signal } = connection;
      connectionRef.current = connection;

      try {
        const model = options?.modelId || DEFAULT_LIVE_TRANSCRIPTION_MODEL_ID;
        const replacesTranscript = mode === 'SMART' && normalizeModelId(model) === DEFAULT_LIVE_TRANSCRIPTION_MODEL_ID;
        const effectiveApiKey = apiKey || getLiveApiKey(appSettings, { modelId: model } as never);
        const ai = await getLiveApiClient(appSettings, undefined, effectiveApiKey);
        signal.throwIfAborted();

        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        const inputAudioContext = new AudioContextClass({ sampleRate: 16000 });
        inputContextRef.current = inputAudioContext;

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (signal.aborted) {
          stream.getTracks().forEach((track) => track.stop());
          return false;
        }
        streamRef.current = stream;

        if (inputAudioContext.state === 'suspended') {
          await inputAudioContext.resume();
        }
        signal.throwIfAborted();

        const microphoneSource = inputAudioContext.createMediaStreamSource(stream);
        inputSourceRef.current = microphoneSource;

        const blob = new Blob([audioWorkletCode], { type: 'application/javascript' });
        const blobUrl = createManagedObjectUrl(blob);

        try {
          await inputAudioContext.audioWorklet.addModule(blobUrl);
        } finally {
          releaseManagedObjectUrl(blobUrl);
        }
        signal.throwIfAborted();

        const workletNode = new AudioWorkletNode(inputAudioContext, 'pcm-processor');
        processorRef.current = workletNode;

        workletNode.port.onmessage = (event) => {
          if (signal.aborted || !isListeningRef.current) return;

          const inputSamples = event.data as Float32Array;
          let sum = 0;
          const sampleCount = inputSamples.length;
          const step = Math.ceil(sampleCount / 100);
          for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex += step) {
            sum += inputSamples[sampleIndex] * inputSamples[sampleIndex];
          }
          const rms = Math.sqrt(sum / (sampleCount / step));
          setVolume(rms);

          const base64Data = float32ToPCM16Base64(inputSamples);
          try {
            sessionRef.current?.sendRealtimeInput({
              audio: { mimeType: 'audio/pcm;rate=16000', data: base64Data },
            });
          } catch (audioSendError) {
            logService.warn('Failed to stream transcribe chunk:', audioSendError);
          }
        };

        microphoneSource.connect(workletNode);
        workletNode.connect(inputAudioContext.destination);

        const liveConfig: LiveConnectConfig = {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {
            mode: AudioTranscriptionConfigMode[mode],
            languageCodes: options?.languageCodes || [],
            customVocabulary:
              options?.customVocabulary && options.customVocabulary.length > 0 ? options.customVocabulary : undefined,
          },
        };

        const session = await connectLiveSocket(
          ai,
          {
            model,
            config: liveConfig,
            callbacks: {
              onopen: () => {
                logService.info('Live Transcription connected', { model });
              },
              onmessage: (msg) => {
                if (!signal.aborted) handleServerMessage(msg, replacesTranscript);
              },
              onclose: () => {
                if (signal.aborted) return;
                sessionRef.current = null;
                if (finishTranscriptRef.current) {
                  finishTranscriptRef.current();
                } else {
                  closeConnection();
                }
              },
              onerror: (liveError) => {
                if (signal.aborted) return;
                const errObj = toError(liveError);
                setError(errObj.message);
                options?.onError?.(errObj);
                if (finishTranscriptRef.current) {
                  finishTranscriptRef.current();
                } else {
                  closeConnection();
                }
              },
            },
          },
          signal,
        );

        if (signal.aborted) {
          session.close();
          return false;
        }
        sessionRef.current = session;
        setIsListening(true);
        return true;
      } catch (startError) {
        if (signal.aborted) return false;
        const errObj = toError(startError);
        setError(errObj.message);
        options?.onError?.(errObj);
        closeConnection();
        return false;
      }
    },
    [
      apiKey,
      appSettings,
      cancelListening,
      closeConnection,
      handleServerMessage,
      isListeningRef,
      options,
      setIsListening,
    ],
  );

  useEffect(() => {
    return () => {
      cancelListening();
    };
  }, [cancelListening]);

  return {
    isListening,
    interimText,
    finalText,
    volume,
    error,
    startListening,
    stopListening,
    cancelListening,
  };
};
