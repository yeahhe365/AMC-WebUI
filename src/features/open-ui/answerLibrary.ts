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

const openUiFormSchema = z.object({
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
    description: 'A short answer in plain text.',
  },
  KeyPoints: {
    props: z.object({ heading: label, points: z.array(text).min(2).max(6) }),
    description: 'Explain a concept in 2–6 distinct points.',
  },
  Metric: {
    props: z.object({ label, value: label, detail: cell.optional() }),
    description: 'A single measurement. Quote the value and include its unit when applicable.',
  },
  Comparison: {
    props: z.object({ columns: z.array(label).min(2).max(6), rows: z.array(z.array(cell).max(6)).min(1).max(30) }),
    description: 'Compare choices in 2–6 columns and 1–30 rows. Use one quoted cell per column, even for numbers.',
  },
  Flow: {
    props: z.object({ steps: z.array(label).min(2).max(12) }),
    description: 'Show a process in 2–12 ordered steps.',
  },
  Branches: {
    props: z.object({
      cause: label,
      outcomes: z
        .array(z.object({ label, outcome: text }))
        .min(2)
        .max(4),
    }),
    description: 'Show 2–4 possible outcomes of one event.',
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
    description: 'Compare 2–12 nonnegative numbers in one unit (up to 24 characters). Use Comparison for larger sets.',
  },
  Checklist: {
    props: z.object({ items: z.array(text).min(1).max(24) }),
    description: 'List 1–24 tasks the reader can mark complete.',
  },
  FollowUp: {
    props: z.object({ label, instruction: z.string().trim().min(1).max(2000) }),
    description: 'Offer a relevant question the reader can click to send.',
  },
  Form: {
    props: openUiFormSchema,
    description:
      'Describe how to use the submitted values. Give 1–12 fields unique keys matching [A-Za-z][A-Za-z0-9_.-]{0,79}. Supply 2–16 distinct options for each select only. A required select needs an explicit choice. A required checkbox must be checked.',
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
    description: `Arrange 1–${MAX_OPEN_UI_COMPONENTS} components in reading order. Group related metrics together.`,
    component: getRenderer(ANSWER_ROOT_NAME),
  });

  return createLibrary({ root: answer.name, components: [answer, ...components] });
}

export const answerLibrary = createAnswerLibrary(() => null);
