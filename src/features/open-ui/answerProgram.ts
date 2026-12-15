import { createParser, isElementNode, split, tokenize, type ElementNode } from '@openuidev/lang-core';
import {
  answerComponents,
  answerHeaderSchema,
  answerLibrary,
  ANSWER_ROOT_NAME,
  MAX_OPEN_UI_COMPONENTS,
  readOpenUiForm,
  type AnswerPartName,
} from './answerLibrary';

const parser = createParser(answerLibrary.toJSONSchema(), answerLibrary.root);
export const MAX_PROGRAM_LENGTH = 100_000;

// The SDK silently skips non-statements. Preserve the source if those gaps contain prose or a cut-off assignment.
function hasSkippedContent(code: string) {
  const hasContent = (gap: string) => gap.replace(/(?:#|\/\/)[^\n]*/g, '').trim().length > 0;
  let offset = 0;
  for (const { start, end } of split(tokenize(code))) {
    if (start === undefined || end === undefined || hasContent(code.slice(offset, start))) return true;
    offset = end;
  }
  return hasContent(code.slice(offset));
}

export function readComparison(value: unknown) {
  const result = answerComponents.Comparison.props.safeParse(value);
  if (!result.success) return null;
  const { columns, rows } = result.data;
  return rows.every((row) => row.length === columns.length) ? result.data : null;
}

export function isReadyPart(value: unknown): value is ElementNode {
  if (!isElementNode(value) || !Object.hasOwn(answerComponents, value.typeName)) return false;
  const name = value.typeName as AnswerPartName;
  if (name === 'Form') return readOpenUiForm(value.props) !== null;
  if (name === 'Comparison') return readComparison(value.props) !== null;
  return answerComponents[name].props.safeParse(value.props).success;
}

export function readAnswerProgram(code: string) {
  if (code.length > MAX_PROGRAM_LENGTH) return null;
  try {
    const { root, meta } = parser.parse(code);
    if (!root || root.typeName !== ANSWER_ROOT_NAME || !Array.isArray(root.props.children)) return null;
    const header = answerHeaderSchema.safeParse(root.props);

    const { children } = root.props;
    if (
      meta.incomplete ||
      meta.unresolved.length ||
      meta.errors.length ||
      !header.success ||
      !children.length ||
      children.length > MAX_OPEN_UI_COMPONENTS ||
      !children.every(isReadyPart) ||
      hasSkippedContent(code)
    )
      return null;

    return { ...header.data, children: children as ElementNode[] };
  } catch {
    return null;
  }
}
