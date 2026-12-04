import { normalizeModelId } from '@/utils/model/modelId';
import {
  buildGeminiTaskInput,
  GeminiTaskHttpError,
  requestGeminiTask,
  type GeminiTaskCredentials,
  type GeminiTaskInput,
} from './geminiTaskRequest';

interface ResearchAnnotation {
  type: string;
  url?: string;
  title?: string;
  end_index?: number;
}

interface ResearchInteraction {
  id?: string;
  status?: string;
  error?: unknown;
  steps?: { type: string; content?: { type: string; text?: string; annotations?: ResearchAnnotation[] }[] }[];
  usage?: { total_input_tokens?: number; total_output_tokens?: number; total_tokens?: number };
}

const POLL_INTERVAL_MS = 5_000;
const MAX_RESEARCH_TIME_MS = 65 * 60_000;
const RESEARCH_REQUEST_TIMEOUT_MS = 30_000;
const textEncoder = new TextEncoder();

const delay = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });

const getCitationUrl = (url: string | undefined) => {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
};

const formatResearchResult = (interaction: ResearchInteraction) => {
  const groundingChunks: { web: { uri: string; title?: string } }[] = [];
  const indicesByUrl = new Map<string, number>();
  const citationsByOffset = new Map<number, Set<number>>();
  const content: string[] = [];
  let textByteLength = 0;

  for (const step of interaction.steps ?? []) {
    if (step.type !== 'model_output') continue;
    for (const part of step.content ?? []) {
      if (part.type !== 'text' || !part.text) continue;
      const partLength = textEncoder.encode(part.text).length;
      const partStart = textByteLength + (content.length ? 2 : 0);
      for (const annotation of part.annotations ?? []) {
        if (annotation.type !== 'url_citation') continue;
        const uri = getCitationUrl(annotation.url);
        if (!uri) continue;
        let index = indicesByUrl.get(uri);
        if (index === undefined) {
          index = groundingChunks.length;
          indicesByUrl.set(uri, index);
          groundingChunks.push({ web: { uri, title: annotation.title } });
        }
        const endIndex = annotation.end_index;
        if (endIndex === undefined || !Number.isInteger(endIndex) || endIndex <= 0 || endIndex > partLength) continue;
        // The relay reports byte offsets local to each text block. The message renderer
        // expects UTF-8 byte offsets in the full Markdown response.
        const offset = partStart + endIndex;
        const indices = citationsByOffset.get(offset) ?? new Set<number>();
        indices.add(index);
        citationsByOffset.set(offset, indices);
      }
      content.push(part.text);
      textByteLength = partStart + partLength;
    }
  }

  if (!content.join('').trim()) throw new Error('Deep Research returned no report.');
  return {
    content: content.join('\n\n'),
    groundingMetadata: {
      groundingChunks,
      groundingSupports: [...citationsByOffset].map(([endIndex, indices]) => ({
        segment: { endIndex },
        groundingChunkIndices: [...indices],
      })),
    },
    promptTokens: interaction.usage?.total_input_tokens,
    completionTokens: interaction.usage?.total_output_tokens,
    totalTokens: interaction.usage?.total_tokens,
    incomplete: interaction.status === 'incomplete',
  };
};

const isTransientPollError = (error: unknown) =>
  error instanceof TypeError ||
  (error instanceof Error && error.name === 'TimeoutError') ||
  (error instanceof GeminiTaskHttpError && (error.status === 429 || error.status >= 500));

const pollInteraction = async (params: {
  credentials: GeminiTaskCredentials;
  interactionId: string;
  signal: AbortSignal;
  startedAt: number;
  initial?: ResearchInteraction;
}) => {
  const { credentials, interactionId, signal, startedAt, initial } = params;
  const path = `interactions/${encodeURIComponent(interactionId)}`;
  const cancel = () => {
    void requestGeminiTask(credentials, `${path}/cancel`, AbortSignal.timeout(10_000), 'POST').catch(() => undefined);
  };
  try {
    signal.throwIfAborted();
    let interaction = initial;
    let pollErrors = 0;
    const deadline = startedAt + MAX_RESEARCH_TIME_MS;
    let checkedAfterDeadline = false;
    while (true) {
      if (interaction?.status === 'completed' || interaction?.status === 'incomplete') {
        return formatResearchResult(interaction);
      }
      if (interaction && !['in_progress', 'queued', 'pending'].includes(interaction.status ?? '')) {
        throw new Error(`Deep Research ended with status: ${interaction.status || 'unknown'}.`);
      }
      if (checkedAfterDeadline) {
        cancel();
        throw new Error('Deep Research exceeded the time limit.');
      }
      const remaining = deadline - Date.now();
      if (remaining > 0 && (interaction || pollErrors)) {
        await delay(Math.min(remaining, POLL_INTERVAL_MS * 2 ** pollErrors), signal);
      }
      // A suspended tab may wake after the deadline with a finished report
      // already on the server. Retrieve it once before declaring a timeout.
      checkedAfterDeadline = Date.now() >= deadline;
      try {
        const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(RESEARCH_REQUEST_TIMEOUT_MS)]);
        interaction = await requestGeminiTask<ResearchInteraction>(credentials, path, requestSignal, 'GET');
        signal.throwIfAborted();
        pollErrors = 0;
      } catch (error) {
        if (signal.aborted || checkedAfterDeadline || !isTransientPollError(error)) throw error;
        pollErrors = Math.min(pollErrors + 1, 3);
      }
    }
  } catch (error) {
    if (signal.aborted) cancel();
    throw error;
  }
};

export const startDeepResearch = async (
  params: GeminiTaskInput,
  onStarted: (id: string, startedAt: number) => void,
) => {
  const { modelId, text, files, signal } = params;
  const input = await buildGeminiTaskInput(text, files);
  signal.throwIfAborted();
  const startedAt = Date.now();
  // Read the id even when Stop is pressed during submission so the job can still be cancelled upstream.
  const interaction = await requestGeminiTask<ResearchInteraction>(
    params,
    'interactions',
    AbortSignal.timeout(RESEARCH_REQUEST_TIMEOUT_MS),
    'POST',
    {
      agent: normalizeModelId(modelId),
      input,
      background: true,
      store: true,
      agent_config: { type: 'deep-research', collaborative_planning: false },
    },
  ).catch((error: unknown) => {
    signal.throwIfAborted();
    throw error;
  });

  if (!interaction.id) throw new Error('Deep Research did not return an interaction ID.');
  if (!signal.aborted) onStarted(interaction.id, startedAt);
  return pollInteraction({
    credentials: params,
    interactionId: interaction.id,
    signal,
    startedAt,
    initial: interaction,
  });
};

export const resumeDeepResearch = (
  credentials: GeminiTaskCredentials,
  id: string,
  signal: AbortSignal,
  startedAt: number,
) => pollInteraction({ credentials, interactionId: id, signal, startedAt });
