import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import type { ChatMessage } from '@/types';
import { useChatStore } from '@/stores/chatStore';
import { focusChatInput } from '@/utils/chat-input/focus';
import { createSearchPattern } from '@/utils/chat/searchSnippet';
import {
  getUserMessageCollapseKey,
  shouldCollapseUserMessageContent,
  type UserMessageCollapseController,
} from '@/components/message/content/userMessageCollapse';
import { getRenderedMessageRows, listenForScrollIntent } from './messageScrollSnapshot';
import { restoreMeasuredPosition } from './useMessageListScrollRestoration';

const HIGHLIGHT = 'amc-search-match';
const IGNORED_TEXT =
  'button, [aria-hidden="true"], [data-code-gutter], [data-code-header], .code-block-expand-overlay, .sr-only';

// Markdown can split one match across inline elements. Keep the renderer's text nodes intact.
function findRenderedMatch(row: HTMLElement, query: string, occurrence: number): Range | undefined {
  const body = row.querySelector('.markdown-body:not(.thought-process-content)');
  if (!body) return;
  const doc = row.ownerDocument;
  const walker = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  const nodes: { node: Node; offset: number }[] = [];
  let text = '';
  let previousBlock: Element | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!node.nodeValue || !parent || parent.closest(IGNORED_TEXT)) continue;
    const block = parent.closest('p, li, pre, td, th, h1, h2, h3, h4, h5, h6');
    if (previousBlock !== block || node.previousSibling?.nodeName === 'BR') text += ' ';
    previousBlock = block;
    nodes.push({ node, offset: text.length });
    text += node.nodeValue;
  }
  for (const match of text.matchAll(createSearchPattern(query))) {
    if (occurrence-- > 0) continue;
    const end = match.index + match[0].length;
    const first = nodes.findLast(({ offset }) => offset <= match.index);
    const last = nodes.findLast(({ offset }) => offset < end);
    if (!first || !last) return;
    const range = doc.createRange();
    range.setStart(first.node, match.index - first.offset);
    range.setEnd(last.node, end - last.offset);
    return range;
  }
  return undefined;
}

// Tables and collapsed code blocks have their own viewport inside the virtualized row.
function revealMatch(range: Range) {
  const rect = range.getClientRects()[0];
  const container = range.startContainer.parentElement?.closest<HTMLElement>('pre, [data-horizontal-scroll]');
  if (!rect) return;
  if (!container) return { top: rect.top, minOffset: 0 };
  const bounds = container.getBoundingClientRect();
  if (container.scrollWidth > container.clientWidth && (rect.left < bounds.left + 48 || rect.right > bounds.right)) {
    container.scrollLeft += rect.left - bounds.left - bounds.width / 3;
  }
  if (container.scrollHeight > container.clientHeight && (rect.top < bounds.top || rect.bottom > bounds.bottom - 48)) {
    container.scrollTop += rect.top - bounds.top - bounds.height / 3;
  }
  const header = container.parentElement?.previousElementSibling;
  const minOffset = header?.matches('[data-code-header]') ? header.getBoundingClientRect().height + 8 : 0;
  return { top: range.getClientRects()[0].top, minOffset };
}

interface TranscriptSearchOptions {
  messages: ChatMessage[];
  scroller: HTMLElement | null;
  scrollToMessage: (index: number) => void;
  userMessageCollapse: UserMessageCollapseController;
  chatInputHeight: number;
}

export const closeTranscriptSearch = () => useChatStore.setState({ searchTarget: null });

export function useTranscriptSearch({
  messages,
  scroller,
  scrollToMessage,
  userMessageCollapse,
  chatInputHeight,
}: TranscriptSearchOptions) {
  const target = useChatStore((state) => state.searchTarget);
  const query = target && 'query' in target ? target.query.trim() : '';
  const [selection, setSelection] = useState({ target, index: 0 });
  const matches = useMemo(() => {
    if (!target) return [];
    if ('messageId' in target) {
      const index = messages.findIndex((message) => message.id === target.messageId);
      return index < 0 ? [] : [{ index, start: 0, end: 1 }];
    }
    if (!query) return [];
    const pattern = createSearchPattern(query);
    const results: { index: number; start: number; end: number }[] = [];
    let total = 0;
    messages.forEach((message, index) => {
      const count = message.content?.match(pattern)?.length ?? 0;
      if (count) results.push({ index, start: total, end: total + count });
      total += count;
    });
    return results;
  }, [messages, query, target]);
  const count = matches.at(-1)?.end ?? 0;
  const current = selection.target === target ? Math.min(selection.index, count - 1) : 0;
  const match = matches.find((result) => result.end > current);
  const index = match?.index;
  const occurrence = match ? current - match.start : 0;
  const message = index === undefined ? undefined : messages[index];
  const messageId = message?.id;
  const { onToggleUserMessageExpanded } = userMessageCollapse;
  const collapsedKey =
    message?.role === 'user' && shouldCollapseUserMessageContent(message.content)
      ? getUserMessageCollapseKey(message.id, message.content)
      : null;
  const getOffset = useEffectEvent((height: number) => Math.max(8, Math.min(96, (height - chatInputHeight) * 0.25)));

  useEffect(() => {
    if (!target || count || useChatStore.getState().searchTarget !== target) return;
    closeTranscriptSearch();
    focusChatInput(0);
  }, [target, count]);

  useEffect(() => {
    if (!target || index === undefined || !messageId || !scroller) return;
    const view = scroller.ownerDocument.defaultView;
    if (!view) return;
    if (collapsedKey) onToggleUserMessageExpanded(collapsedKey, true);
    const highlights = view.CSS?.highlights;
    let range: Range | undefined;
    let highlightedRow: HTMLElement | undefined;
    const updateHighlight = (refresh = false) => {
      const row = getRenderedMessageRows(scroller).find((element) => element.dataset.messageId === messageId);
      if (!refresh && row === highlightedRow) return;
      highlightedRow?.removeAttribute('data-search-hit');
      highlightedRow = row;
      highlights?.delete(HIGHLIGHT);
      range = row && query ? findRenderedMatch(row, query, occurrence) : undefined;
      if (range && highlights && view.Highlight) highlights.set(HIGHLIGHT, new view.Highlight(range));
      else row?.setAttribute('data-search-hit', 'true');
    };
    const seek = () => scrollToMessage(index);
    seek();
    updateHighlight();
    const observer = new view.MutationObserver((changes) => {
      updateHighlight(changes.some((change) => highlightedRow?.contains(change.target)));
    });
    observer.observe(scroller, { childList: true, subtree: true, characterData: true });
    const stopAligning = restoreMeasuredPosition(
      view,
      scroller,
      {
        messageId,
        topOffset: getOffset(scroller.clientHeight),
        getMatchPosition: () => range && revealMatch(range),
      },
      seek,
      () => stopListening(),
    );
    const stopListening = listenForScrollIntent(scroller, stopAligning);
    const clearMediaTarget = query
      ? undefined
      : view.setTimeout(() => {
          if (useChatStore.getState().searchTarget === target) closeTranscriptSearch();
        }, 3000);
    return () => {
      view.clearTimeout(clearMediaTarget);
      stopListening();
      stopAligning();
      observer.disconnect();
      highlightedRow?.removeAttribute('data-search-hit');
      highlights?.delete(HIGHLIGHT);
    };
  }, [
    target,
    messageId,
    query,
    index,
    occurrence,
    scroller,
    scrollToMessage,
    collapsedKey,
    onToggleUserMessageExpanded,
  ]);

  if (!match || !target || !('query' in target)) return null;
  return {
    index: match.index,
    target,
    current,
    count,
    move: (delta: number) => setSelection({ target, index: (current + delta + count) % count }),
  };
}
