import { getLiveApiProxyBaseUrl } from '@/runtime/runtimeConfig';
import { resolveConfiguredGeminiBaseUrl, toAbsoluteHttpUrl } from '@/services/api/geminiApiBaseUrl';
import { verifyServerAccessPassword } from '@/services/api/apiAuthHeaders';
import { SERVER_MANAGED_API_KEY } from '@/utils/api/apiKeySelection';
import { normalizeGeminiApiBaseUrl } from '@/utils/api/apiProxyUrl';
import { normalizeModelId } from '@/utils/model/modelId';
import type { GeminiTaskInput } from './geminiTaskRequest';

interface RoboticsFrame {
  type: string;
  text?: string;
  transcription?: { text?: string };
  error?: string;
}

const SETUP_TIMEOUT_MS = 30_000;
const TURN_IDLE_TIMEOUT_MS = 120_000;

const roboticsSocketUrl = async ({ appSettings, apiKey }: GeminiTaskInput) => {
  const liveProxy = getLiveApiProxyBaseUrl();
  const upstream = resolveConfiguredGeminiBaseUrl(appSettings);
  const base = liveProxy || (upstream && /^https?:\/\//i.test(upstream) ? normalizeGeminiApiBaseUrl(upstream) : null);
  if (!base || (!liveProxy && apiKey === SERVER_MANAGED_API_KEY)) {
    throw new Error('Robotics Streaming requires a Gemini relay with a WebSocket endpoint.');
  }

  const endpoint = new URL(`${base.replace(/\/+$/, '')}${liveProxy ? '' : '/v1'}/robotics/stream`, location.origin);
  if (liveProxy && appSettings.serverAccessPassword?.trim()) {
    // WebSocket handshakes use the access cookie issued by the HTTP verifier.
    const verifyBase = new URL(toAbsoluteHttpUrl(liveProxy)).origin;
    const { ok, message } = await verifyServerAccessPassword(appSettings.serverAccessPassword, verifyBase);
    if (!ok) throw new Error(message);
  }
  endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:';
  if (apiKey !== SERVER_MANAGED_API_KEY) endpoint.searchParams.set('key', apiKey);
  return endpoint;
};

export const streamRoboticsText = async (params: GeminiTaskInput, onText: (delta: string) => void): Promise<string> => {
  const { modelId, text, signal } = params;
  signal.throwIfAborted();
  const url = await roboticsSocketUrl(params);
  signal.throwIfAborted();

  return new Promise<string>((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.binaryType = 'arraybuffer';
    let isReady = false;
    let streamingChannel: 'text' | 'output_transcription' | undefined;
    let responseText = '';
    let transcription = '';
    let timer: ReturnType<typeof setTimeout>;
    const finish = (error?: unknown) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.close();
      if (error) reject(error);
      else resolve(responseText || transcription);
    };
    const onAbort = () => finish(signal.reason);
    const startTimer = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => finish(new Error('Robotics Streaming timed out.')), ms);
    };
    startTimer(SETUP_TIMEOUT_MS);
    signal.addEventListener('abort', onAbort, { once: true });

    socket.onopen = () => {
      socket.send(
        JSON.stringify({
          type: 'setup',
          model: normalizeModelId(modelId),
          input_modalities: ['text'],
          output_modalities: ['text'],
        }),
      );
    };
    socket.onclose = ({ code, reason }) => {
      finish(new Error(reason || `Robotics Streaming connection closed (WebSocket ${code}).`));
    };
    socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
      try {
        const frame = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data)) as RoboticsFrame;
        if (isReady) startTimer(TURN_IDLE_TIMEOUT_MS);
        switch (frame.type) {
          case 'setup_complete':
            if (isReady) break;
            isReady = true;
            startTimer(TURN_IDLE_TIMEOUT_MS);
            socket.send(JSON.stringify({ type: 'text', text }));
            break;
          case 'text':
          case 'output_transcription': {
            const delta = frame.type === 'text' ? frame.text : frame.transcription?.text;
            if (!delta) break;
            streamingChannel ??= frame.type;
            if (frame.type === 'text') responseText += delta;
            else transcription += delta;
            if (streamingChannel === frame.type) onText(delta);
            break;
          }
          case 'turn_complete':
            finish((responseText || transcription).trim() ? undefined : new Error('Robotics returned no text.'));
            break;
          case 'error':
          case 'interrupted':
          case 'closed':
            finish(new Error(frame.error || 'Robotics Streaming ended before completing the reply.'));
            break;
        }
      } catch (error) {
        finish(error);
      }
    };
  });
};
