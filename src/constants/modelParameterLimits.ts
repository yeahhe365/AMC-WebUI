export const MODEL_PARAMETER_LIMITS = {
  temperature: { min: 0, max: 2 },
  topP: { min: 0, max: 1 },
  topK: { min: 0, max: 128 },
  maxOutputTokens: { min: 1, max: 131072 },
  thinkingBudget: { min: 0, max: 65536 },
  contextWindow: { min: 1024, max: 10000000 },
  penalty: { min: -2, max: 2 },
} as const;

export const getParameterWithinLimits = (value: number | undefined, { min, max }: { min: number; max: number }) =>
  value !== undefined && value >= min && value <= max ? value : undefined;
