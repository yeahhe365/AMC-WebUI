import type { ChatMessage } from '@/types';

export function createSearchPattern(query: string) {
  const literal = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(literal.replace(/\s+/g, '\\s+'), 'giu');
}

/** Keep the first body match near the start of a short excerpt. */
export function extractSearchSnippet(messages: readonly ChatMessage[] | undefined, query: string): string | null {
  if (!messages?.length) return null;
  const needle = query.trim().replace(/\s+/g, ' ');
  if (!needle) return null;

  const lowerQuery = needle.toLowerCase();
  const firstSpace = lowerQuery.indexOf(' ');
  const firstTerm = firstSpace === -1 ? '' : lowerQuery.slice(0, firstSpace);
  const surroundingLength = Math.max(0, 60 - needle.length);
  const before = Math.min(18, Math.floor(surroundingLength / 2));
  const after = surroundingLength - before;

  for (const message of messages) {
    if (message?.isInternalToolMessage || typeof message?.content !== 'string') continue;

    // Avoid rebuilding entire messages that cannot contain the phrase.
    if (firstTerm && !message.content.toLowerCase().includes(firstTerm)) continue;
    const content = firstTerm ? message.content.replace(/\s+/g, ' ') : message.content;
    const match = content.toLowerCase().indexOf(lowerQuery);
    if (match === -1) continue;

    const start = Math.max(0, match - before);
    const end = Math.min(content.length, match + needle.length + after);
    const excerpt = content.slice(start, end).replace(/\s+/g, ' ').trim();
    return `${start > 0 ? '…' : ''}${excerpt}${end < content.length ? '…' : ''}`;
  }

  return null;
}
