import { useState, useEffect, useRef, useMemo } from 'react';
import { OPEN_UI_FENCE_LANGUAGE } from '@/utils/live-ui/openUiProtocol';
import { hasStreamingMarkupFence, isLikelyStreamingHtmlArtifact } from '@/utils/markdown';

/** Matches both completed fenced code blocks and incomplete/open fences streaming to end-of-string. */
const FENCED_CODE_BLOCK_REGEX = /(```[\s\S]*?```|```[\s\S]*$)/g;
/** Matches GitHub Flavored Markdown table delimiter rows (e.g. `|---|---|` or `|:---:|:---|`). */
const GFM_TABLE_REGEX = /(?:^|\n)\|[^\n]*\|\s*\n\|(?:\s*:?-{3,}:?\s*\|)+/;
const RENDER_THROTTLE_MS = 60;
const OPEN_UI_FENCE = new RegExp('^[ \\t]*(?:`{3,}|~{3,})[ \\t]*' + OPEN_UI_FENCE_LANGUAGE + '(?=\\s|$)', 'im');
const DEFAULT_CHARS_PER_FRAME = 1;
const CATCH_UP_SPEEDS = [
  { lagThreshold: 200, charsPerFrame: 15 },
  { lagThreshold: 100, charsPerFrame: 8 },
  { lagThreshold: 50, charsPerFrame: 5 },
  { lagThreshold: 20, charsPerFrame: 3 },
  { lagThreshold: 5, charsPerFrame: 2 },
] as const;

const hasStreamingSensitiveMarkdownTable = (text: string) => {
  return text.split(FENCED_CODE_BLOCK_REGEX).some((segment, index) => index % 2 === 0 && GFM_TABLE_REGEX.test(segment));
};

// When the bypass is active (streaming a table / artifact), grow the displayed
// text to the next whole line instead of the whole received text at once. A
// whole-text swap turns plain-text table lines into a rendered <table> in a
// single frame — an abrupt height jump that makes Virtuoso reposition the
// viewport. Line-by-line growth keeps the message height smooth while the
// table streams in.
const getBypassNextText = (current: string, target: string): string => {
  if (current.length >= target.length) return target;
  const nextNewline = target.indexOf('\n', current.length);
  if (nextNewline === -1) return target;
  return target.slice(0, nextNewline + 1);
};

const getCharsToAdd = (lag: number): number =>
  CATCH_UP_SPEEDS.find(({ lagThreshold }) => lag > lagThreshold)?.charsPerFrame ?? DEFAULT_CHARS_PER_FRAME;

/**
 * A hook that provides a "typing effect" for streaming text.
 * It catches up to the target text smoothly instead of jumping in large chunks.
 */
export const useSmoothStreaming = (text: string | undefined | null, isStreaming: boolean) => {
  const safeText = text || '';
  const isDocumentHidden = typeof document !== 'undefined' && document.hidden;
  // History never animates. Only split a live reply into fenced segments if it could contain a table.
  const displayMode = useMemo(() => {
    if (!isStreaming) return 'instant';
    if (safeText.includes('|') && hasStreamingSensitiveMarkdownTable(safeText)) return 'line';
    if (OPEN_UI_FENCE.test(safeText) || isLikelyStreamingHtmlArtifact(safeText) || hasStreamingMarkupFence(safeText)) {
      return 'instant';
    }
    return 'character';
  }, [isStreaming, safeText]);
  const [displayedText, setDisplayedText] = useState(isStreaming ? '' : safeText);

  const displayedTextRef = useRef(isStreaming ? '' : safeText);
  const lastRenderTimeRef = useRef<number>(0);

  useEffect(() => {
    if (displayMode === 'instant') {
      displayedTextRef.current = safeText;
      return;
    }
    if (displayedTextRef.current === safeText) return;

    let frame: number;
    const animate = (time: DOMHighResTimeStamp) => {
      if (typeof document !== 'undefined' && document.hidden) return;

      const current = displayedTextRef.current;
      const lag = safeText.length - current.length;
      const nextText =
        displayMode === 'line'
          ? getBypassNextText(current, safeText)
          : safeText.slice(0, current.length + getCharsToAdd(lag));
      displayedTextRef.current = nextText;

      const caughtUp = nextText.length === safeText.length;
      if (caughtUp || time - lastRenderTimeRef.current > RENDER_THROTTLE_MS) {
        setDisplayedText(nextText);
        lastRenderTimeRef.current = time;
      }
      if (!caughtUp) frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [displayMode, safeText]);

  return isDocumentHidden || displayMode === 'instant' ? safeText : displayedText;
};
