import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

const createParser = () => unified().use(remarkParse).use(remarkGfm);
let parser: ReturnType<typeof createParser> | undefined;

export const parseMarkdownBlocks = (markdown: string) => {
  parser ??= createParser();
  return parser.parse(markdown).children;
};

export const codeBlockPattern = /`{3}|~{3}|^(?: {4}| {0,3}\t)/m;
const openingFencePattern = /^(`{3,}|~{3,})/;

interface MarkdownNode {
  type: string;
  lang?: string | null;
  value?: string;
  children?: readonly MarkdownNode[];
  position?: { start: { offset?: number; line: number }; end: { offset?: number; line: number; column: number } };
}

export interface MarkdownCodeBlock {
  start: number;
  end: number;
  language: string;
  code: string;
  fenced: boolean;
  closed: boolean;
  topLevel: boolean;
}

export const getMarkdownCodeBlocks = (markdown: string): MarkdownCodeBlock[] => {
  if (!codeBlockPattern.test(markdown)) return [];

  const blocks: MarkdownCodeBlock[] = [];
  const collect = (node: MarkdownNode, topLevel: boolean) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (node.type !== 'code' || start === undefined || end === undefined || !node.position) {
      node.children?.forEach((child) => collect(child, false));
      return;
    }

    const fenced = openingFencePattern.test(markdown.slice(start));
    const code = node.value ?? '';
    // A closed fence has a separate final line after the code value.
    const contentLineCount = code.split(/\r\n?|\n/).length;
    const closed =
      fenced && node.position.end.column > 1 && node.position.end.line - node.position.start.line > contentLineCount;
    blocks.push({ start, end, language: node.lang ?? '', code, fenced, closed, topLevel });
  };

  parseMarkdownBlocks(markdown).forEach((node) => collect(node, true));
  return blocks;
};
