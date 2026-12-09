import { createLibrary, defineComponent } from '@openuidev/lang-core';
import { z } from 'zod/v4';

const label = z.string().trim().min(1).max(160);
const text = z.string().trim().min(1).max(8000);
const cell = z.string().max(1000);
export const MAX_OPEN_UI_COMPONENTS = 20;

const formField = z.object({
  key: z
    .string()
    .regex(/^[a-zA-Z][a-zA-Z0-9_.-]{0,79}$/)
    .refine((key) => !Object.hasOwn(Object.prototype, key)),
  label,
  kind: z.enum(['text', 'textarea', 'number', 'date', 'checkbox', 'select']),
  required: z.boolean().optional(),
  options: z.array(label).min(2).max(16).optional(),
});

export const openUiFormSchema = z.object({
  title: label,
  instruction: z.string().trim().min(1).max(2000),
  fields: z.array(formField).min(1).max(12),
  submitLabel: label.optional(),
});

export function readOpenUiForm(value: unknown) {
  const result = openUiFormSchema.safeParse(value);
  if (!result.success) return null;
  const { fields } = result.data;
  const distinctKeys = new Set(fields.map(({ key }) => key));
  if (distinctKeys.size !== fields.length) return null;
  if (fields.some(({ kind, options }) => kind === 'select' && (!options || new Set(options).size !== options.length))) {
    return null;
  }
  return result.data;
}

export const answerComponents = {
  Text: {
    props: z.object({ text }),
    description:
      'A short answer or explanation in plain text. Use Markdown outside the block for rich prose, links and code.',
  },
  KeyPoints: {
    props: z.object({ heading: label, points: z.array(text).min(2).max(6) }),
    description: 'A short set of key points that explain a concept, each adding a different idea.',
  },
  Metric: {
    props: z.object({ label, value: label, detail: cell.optional() }),
    description: 'A meaningful number or measurement, with a short optional explanation.',
  },
  Comparison: {
    props: z.object({ columns: z.array(label).min(2).max(6), rows: z.array(z.array(cell).max(6)).min(1).max(30) }),
    description: 'A table comparing choices on shared criteria. Each row must have one cell per column.',
  },
  Flow: {
    props: z.object({ steps: z.array(label).min(2).max(12) }),
    description: 'A simple diagram showing an ordered process or chain of causes.',
  },
  Branches: {
    props: z.object({
      cause: label,
      outcomes: z
        .array(z.object({ label, outcome: text }))
        .min(2)
        .max(4),
    }),
    description: 'A diagram showing different outcomes of the same event or starting point.',
  },
  Bars: {
    props: z.object({
      label,
      unit: z.string().max(24),
      items: z
        .array(z.object({ label, value: z.number().nonnegative() }))
        .min(2)
        .max(12),
    }),
    description: 'Horizontal bars for comparing supplied nonnegative measurements in the same unit.',
  },
  Checklist: {
    props: z.object({ items: z.array(text).min(1).max(24) }),
    description: 'A checklist for steps the reader can mark complete independently.',
  },
  FollowUp: {
    props: z.object({ label, instruction: z.string().trim().min(1).max(2000) }),
    description: 'A button that sends the given follow-up question when the reader clicks it.',
  },
  Form: {
    props: openUiFormSchema,
    description:
      'Collect values and submit a follow-up. Each field has a unique ASCII key, a label and a kind. Use options only for select fields.',
  },
};

export type AnswerPartName = keyof typeof answerComponents;
export const ANSWER_ROOT_NAME = 'Answer';

export const answerHeaderSchema = z.object({
  title: label.nullish(),
  summary: z.string().trim().min(1).max(480).nullish(),
});

export function createAnswerLibrary<Component>(
  getRenderer: (name: AnswerPartName | typeof ANSWER_ROOT_NAME) => Component,
) {
  const components = (Object.keys(answerComponents) as AnswerPartName[]).map((name) =>
    defineComponent<z.ZodObject, Component>({ name, ...answerComponents[name], component: getRenderer(name) }),
  );
  const answer = defineComponent({
    name: ANSWER_ROOT_NAME,
    props: z.object({
      children: z
        .array(z.union(components.map(({ ref }) => ref)))
        .min(1)
        .max(MAX_OPEN_UI_COMPONENTS),
      ...answerHeaderSchema.shape,
    }),
    description:
      'Components in reading order, with an optional heading and one-sentence takeaway for structured replies.',
    component: getRenderer(ANSWER_ROOT_NAME),
  });

  return createLibrary({ root: answer.name, components: [answer, ...components] });
}

export const answerLibrary = createAnswerLibrary(() => null);
