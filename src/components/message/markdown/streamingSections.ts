import { parseMarkdownBlocks } from '@/utils/markdown/markdownCodeBlocks';

// Group small blocks to amortize ReactMarkdown's processor setup. Only the
// final group can grow. Recheck it once a new paragraph actually starts.
const MIN_SECTION_LENGTH = 512;
const WHOLE_DOCUMENT = [0];

// Batch syntax highlighting while the latest lines are still arriving. Only
// split at LF so Markdown's trailing newline is part of the original source.
const MIN_CODE_LENGTH = 1024;
const CODE_BATCH_SIZE = 128;
export function getCodePrefix(text: string) {
  if (text.length < MIN_CODE_LENGTH || !/^(?:`{3}|~{3})/m.test(text) || text.includes('\r')) return '';
  const boundary = text.length - (text.length % CODE_BATCH_SIZE);
  const end = text.lastIndexOf('\n', boundary - 1) + 1;
  if (end < MIN_CODE_LENGTH || text.length - end > CODE_BATCH_SIZE * 2) return '';
  const tail = text.slice(end);
  // A closing fence can turn the rest of the reply back into Markdown.
  if (/^ {0,3}(?:`{3}|~{3})/m.test(tail) || tail.includes('\0')) return '';
  return text.slice(0, end);
}

export function getOpenCodeOffset(prefix: string) {
  if (!prefix) return;
  const block = parseMarkdownBlocks(prefix).at(-1);
  if (block?.type !== 'code' || block.position?.end.offset !== prefix.length) return;
  const { column, offset } = block.position.start;
  if (column !== 1 || offset === undefined || block.value.length < MIN_CODE_LENGTH) return;
  // An enclosing HTML element can change the rendered tree.
  if (prefix.slice(0, offset).includes('<')) return;
  if (!prefix.startsWith('```', offset) && !prefix.startsWith('~~~', offset)) return;
  return offset;
}

// Unresolved references are plain text until a definition arrives. Keep them
// in the growing tail so a late definition never moves an earlier table.
const hasDocumentReference = (node: ReturnType<typeof parseMarkdownBlocks>[number]): boolean => {
  if ('identifier' in node) return true;
  if (node.type === 'text') return node.value.includes('[');
  return 'children' in node && node.children.some(hasDocumentReference);
};

export function createStreamingSectionIndex() {
  let indexed = '';
  let offsets = WHOLE_DOCUMENT;

  return (text: string) => {
    if (text.length <= MIN_SECTION_LENGTH) return WHOLE_DOCUMENT;

    // Keep raw tags and display math together with everything they may span.
    const markup = text.search(/<[a-z!/?]|\$\$/i);
    const limit = markup < 0 ? text.length - 1 : markup;
    // A closed fence can be followed directly by prose without a blank line.
    const nextStart = Math.max(
      text.lastIndexOf('\n\n', limit - 2) + 2,
      text.lastIndexOf('```\n', limit - 4) + 4,
      text.lastIndexOf('~~~\n', limit - 4) + 4,
    );
    if (nextStart < MIN_SECTION_LENGTH) return WHOLE_DOCUMENT;
    const prefix = text.slice(0, nextStart + 1);
    if (prefix === indexed) return offsets;
    if (!prefix.startsWith(indexed)) offsets = WHOLE_DOCUMENT;
    indexed = prefix;

    const start = offsets[offsets.length - 1];
    if (nextStart - start < MIN_SECTION_LENGTH) return offsets;

    // Ask the same GFM parser that renders the reply. Blank lines inside
    // fences, lists and block quotes are not independent Markdown documents.
    const blocks = parseMarkdownBlocks(prefix.slice(start));
    const next = [...offsets];
    for (let i = 1; i < blocks.length; i++) {
      if (hasDocumentReference(blocks[i - 1])) break;
      const position = blocks[i].position?.start;
      if (position?.column !== 1 || position.offset === undefined) continue;
      const offset = start + position.offset;
      if (offset - next[next.length - 1] < MIN_SECTION_LENGTH) continue;
      const previous = blocks[i - 1];
      const afterFence =
        previous.type === 'code' &&
        previous.position?.end.offset === position.offset - 1 &&
        (prefix.startsWith('```\n', offset - 4) || prefix.startsWith('~~~\n', offset - 4));
      if (!afterFence && !prefix.startsWith('\n\n', offset - 2)) continue;
      // Parsers strip a BOM only at the start of the document.
      if (prefix[offset] === '\uFEFF') continue;
      // A partial list marker can still join the preceding list.
      if (blocks[i - 1].type === 'list' && /[0-9*+-]/.test(prefix[offset])) continue;
      next.push(offset);
    }
    offsets = next;
    return offsets;
  };
}
