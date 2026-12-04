import { parseDecisionPrompt } from '@/utils/chat/decisionPrompt';
import { normalizeModelId } from '@/utils/model/modelId';
import { buildGeminiTaskInput, requestGeminiTask, type GeminiTaskInput } from './geminiTaskRequest';

export const createGeminiDecision = async (params: GeminiTaskInput) => {
  const { modelId, text, files, signal } = params;
  const { input, questions } = parseDecisionPrompt(text);
  const payload = await buildGeminiTaskInput(input, files);
  if (!payload.length) throw new Error('Enter text or attach a file for Gemini Decision to evaluate.');
  const result = await requestGeminiTask<{
    answers?: Record<string, unknown>;
    usage?: { total_input_tokens?: number; total_output_tokens?: number; total_tokens?: number };
    error?: unknown;
  }>(params, 'decisions', signal, 'POST', { model: normalizeModelId(modelId), input: payload, questions });

  if (!result.answers || !Object.keys(result.answers).length) throw new Error('Gemini Decision returned no answers.');
  const json = JSON.stringify(result.answers, null, 2);
  return {
    content: `\`\`\`json\n${json}\n\`\`\``,
    promptTokens: result.usage?.total_input_tokens,
    completionTokens: result.usage?.total_output_tokens,
    totalTokens: result.usage?.total_tokens,
  };
};
