import { createParser, isElementNode, type ElementNode } from '@openuidev/lang-core';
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
const MAX_PROGRAM_LENGTH = 100_000;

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

export function readAnswerProgram(code: string, isLoading = false) {
  if (code.length > MAX_PROGRAM_LENGTH) return null;
  try {
    const { root, meta } = parser.parse(code);
    if (!root || root.typeName !== ANSWER_ROOT_NAME || !Array.isArray(root.props.children)) return null;
    const header = answerHeaderSchema.safeParse(root.props);
    if (isLoading) return { ...header.data, children: root.props.children.filter(isReadyPart) };

    const { children } = root.props;
    if (
      meta.incomplete ||
      meta.unresolved.length ||
      meta.errors.length ||
      !header.success ||
      !children.length ||
      children.length > MAX_OPEN_UI_COMPONENTS ||
      !children.every(isReadyPart)
    )
      return null;

    return { ...header.data, children: children as ElementNode[] };
  } catch {
    return null;
  }
}
