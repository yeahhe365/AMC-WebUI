import { z } from 'zod';
import { MediaResolution, THINKING_LEVELS, THIRD_PARTY_TEMPLATE_IDS, normalizeModelApiModeTag } from '@/types';
import type { ModelPreferencesBackup } from '@/stores/modelPreferencesStore';
import { sanitizeModelOptions } from '@/utils/model/modelSorting';

const capabilitiesSchema = z
  .object({
    vision: z.boolean(),
    thinking: z.boolean(),
    tools: z.boolean(),
    webSearch: z.boolean(),
    image: z.boolean(),
    embedding: z.boolean(),
    audio: z.boolean(),
    free: z.boolean(),
  })
  .partial();

const cachedModelSettingsSchema = z
  .object({
    mediaResolution: z.enum(MediaResolution).optional().catch(undefined),
    thinkingBudget: z.number(),
    thinkingLevel: z.enum(THINKING_LEVELS),
  })
  .partial();

const modelParametersSchema = z
  .object({
    temperature: z.number(),
    maxOutputTokens: z.number(),
    topP: z.number(),
    topK: z.number(),
    presencePenalty: z.number(),
    frequencyPenalty: z.number(),
    stopSequences: z.array(z.string()),
    seed: z.number(),
    reasoningEffort: z.enum(['none', 'low', 'medium', 'high']),
    thinkingBudget: z.number(),
    thinkingLevel: z.enum(THINKING_LEVELS),
  })
  .partial();

const modelOptionSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string(),
  isPinned: z.boolean().optional(),
  apiMode: z.unknown().transform(normalizeModelApiModeTag).optional(),
  providerId: z.string().optional(),
  templateId: z.enum(THIRD_PARTY_TEMPLATE_IDS).optional(),
  connectionName: z.string().optional(),
  unavailable: z.boolean().optional(),
  missingApiKey: z.boolean().optional(),
  visibleInSelector: z.boolean().optional(),
  enableThinking: z.boolean().optional(),
  enableTools: z.boolean().optional(),
  contextWindow: z.number().optional(),
  maxOutputTokens: z.number().optional(),
  capabilities: capabilitiesSchema.optional(),
  ownedBy: z.string().optional(),
  parameters: modelParametersSchema.optional(),
});

export const modelPreferencesBackupSchema = z.object({
  customModels: z.array(modelOptionSchema).transform(sanitizeModelOptions).nullable(),
  knownDefaultModelIds: z.array(z.string()).nullable(),
  modelSettingsCache: z.record(z.string(), cachedModelSettingsSchema),
}) satisfies z.ZodType<ModelPreferencesBackup>;
