import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import { closeTranscriptSearch } from './hooks/useTranscriptSearch';

interface TranscriptSearchBarProps {
  target: { query: string };
  current: number;
  count: number;
  move: (delta: number) => void;
  scroller: HTMLElement | null;
}

const buttonClass = `inline-flex size-8 pointer-coarse:size-11 shrink-0 items-center justify-center rounded-lg text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`;

export function TranscriptSearchBar({ target, current, count, move, scroller }: TranscriptSearchBarProps) {
  const { t } = useI18n();
  const query = target.query.trim();
  const bar = useRef<HTMLElement>(null);
  const close = () => {
    closeTranscriptSearch();
    scroller?.focus({ preventScroll: true });
  };
  useEffect(() => {
    bar.current?.focus({ preventScroll: true });
  }, [target]);
  return (
    <nav
      ref={bar}
      tabIndex={-1}
      aria-label={t('historySearchResults')}
      className="mx-auto flex w-full max-w-[var(--chat-content-width)] shrink-0 items-center gap-2 px-3 py-1 text-sm text-[var(--theme-text-secondary)] focus:outline-none"
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
        else if (event.key === 'ArrowUp') move(-1);
        else if (event.key === 'ArrowDown') move(1);
        else if (event.key === 'Enter' && event.target === event.currentTarget) move(event.shiftKey ? -1 : 1);
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <Search size={15} aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 flex-1 truncate font-medium text-[var(--theme-text-primary)]" title={query}>
        {query}
      </span>
      <span role="status" className="whitespace-nowrap text-xs tabular-nums">
        {current + 1} / {count}
      </span>
      <div className="flex">
        {count > 1 && (
          <>
            <button
              type="button"
              className={buttonClass}
              aria-label={t('historySearchPreviousMatch')}
              onClick={() => move(-1)}
            >
              <ChevronUp size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={buttonClass}
              aria-label={t('historySearchNextMatch')}
              onClick={() => move(1)}
            >
              <ChevronDown size={17} aria-hidden="true" />
            </button>
          </>
        )}
        <button type="button" className={buttonClass} aria-label={t('historySearchClose')} onClick={close}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
