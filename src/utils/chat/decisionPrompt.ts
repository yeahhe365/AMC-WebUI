const DECISION_QUESTION_TYPES = ['noul', 'choice', 'score'] as const;
type DecisionQuestionType = (typeof DECISION_QUESTION_TYPES)[number];

interface DecisionQuestion {
  type: DecisionQuestionType;
  instructions?: unknown;
  criteria?: unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const isDecisionQuestion = (value: unknown): value is DecisionQuestion =>
  isRecord(value) && DECISION_QUESTION_TYPES.some((type) => type === value.type);

export const parseDecisionPrompt = (text: string): { input: string; questions: Record<string, DecisionQuestion> } => {
  const draft = text.trim();
  // The composer puts quoted messages before the draft. Keep them as input to
  // the decision while parsing the template from the user's draft alone.
  const lines = draft.split(/\r?\n/);
  const draftStart = lines.findIndex((line) => line.trim() && !/^(?:>|\*\*Quote \d+\*\*:$)/.test(line));
  const quotedContext = draftStart > 0 ? lines.slice(0, draftStart).join('\n').trim() : '';
  const template = quotedContext ? lines.slice(draftStart).join('\n').trim() : draft;
  const json = /^```json[\t ]*\r?\n([\s\S]*)\r?\n```$/i.exec(template)?.[1];
  if (json !== undefined || template.startsWith('{')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json ?? template);
    } catch {
      throw new Error('Enter valid JSON for the Decision template.');
    }
    if (!isRecord(parsed) || typeof parsed.input !== 'string' || !isRecord(parsed.questions)) {
      throw new Error('A Decision template needs a text input and a questions object.');
    }
    const questions = Object.entries(parsed.questions);
    if (!questions.length || !questions.every(([id, question]) => id.trim() && isDecisionQuestion(question))) {
      throw new Error('Add at least one named Decision question of type noul, choice, or score.');
    }
    return {
      input: [quotedContext, parsed.input.trim()].filter(Boolean).join('\n\n'),
      questions: parsed.questions as Record<string, DecisionQuestion>,
    };
  }

  const paragraphs = draft.split(/\r?\n[\t ]*\r?\n/);
  const instructions = paragraphs.pop()?.trim() ?? '';
  const input = paragraphs.length ? paragraphs.join('\n\n').trim() : instructions;
  return { input, questions: { result: { type: 'noul', instructions } } };
};

export const createDecisionTemplate = (
  type: DecisionQuestionType,
  input: string,
  instructions: string,
  criteria?: unknown,
): string => {
  const values = { input, questions: { result: { type, instructions, ...(criteria ? { criteria } : {}) } } };
  return `\`\`\`json\n${JSON.stringify(values, null, 2)}\n\`\`\``;
};
