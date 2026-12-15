import { useLayoutEffect, useRef, type RefObject } from 'react';
import { CheckCircle2, ChevronRight, RotateCcw, SearchX } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import type { AppSettings } from '@/types';
import type { ModifiedSetting } from '@/utils/modifiedSettings';
import type { SettingsSearchResult } from '@/utils/settingsSearch';
import { HighlightedText } from './HighlightedText';

interface ModifiedSettingsListProps {
  results: (ModifiedSetting & SettingsSearchResult)[];
  query: string;
  onSelect: (item: SettingsSearchResult, focusField: boolean) => void;
  onReset: (patch: Partial<AppSettings>) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

// Each row has two separate actions, so use ordinary buttons instead of
// putting interactive descendants inside a combobox option.
export function ModifiedSettingsList({ results, query, onSelect, onReset, searchInputRef }: ModifiedSettingsListProps) {
  const { t } = useI18n();
  const list = useRef<HTMLUListElement>(null);
  const resetIndex = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (resetIndex.current === null) return;
    const index = Math.min(resetIndex.current, results.length - 1);
    resetIndex.current = null;
    const link = list.current?.children[index]?.querySelector<HTMLButtonElement>('[data-modified-link]');
    (link ?? searchInputRef.current)?.focus();
  }, [results, searchInputRef]);

  if (!results.length) {
    const Icon = query.trim() ? SearchX : CheckCircle2;
    return (
      <div
        role="status"
        className="flex flex-col items-center gap-3 py-10 text-center text-sm text-[var(--theme-text-secondary)] [@media(max-height:320px)]:py-0"
      >
        <Icon size={24} strokeWidth={1.5} aria-hidden="true" />
        {t(query.trim() ? 'settingsSearchNoResults' : 'settingsModifiedEmpty')}
      </div>
    );
  }

  return (
    <ul
      ref={list}
      aria-label={t('settingsModifiedTitle')}
      className="@container/changes divide-y divide-[var(--theme-border-secondary)]/50"
      onKeyDown={(event) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        const row = (event.target as HTMLElement).closest('li');
        const next = event.key === 'ArrowDown' ? row?.nextElementSibling : row?.previousElementSibling;
        event.preventDefault();
        (next?.querySelector<HTMLButtonElement>('[data-modified-link]') ?? searchInputRef.current)?.focus();
      }}
    >
      {results.map((item, index) => (
        <li key={item.id} className="flex items-center gap-2 py-2 @sm/changes:gap-4">
          <button
            type="button"
            data-modified-link={item.id}
            onClick={() => onSelect(item, true)}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg py-2 text-left wrap-anywhere hover:bg-[var(--theme-bg-tertiary)]/50 focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] @sm/changes:px-3"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-[var(--theme-text-secondary)]">
              <span className="text-sm font-medium text-[var(--theme-text-primary)]">
                <HighlightedText text={item.label} query={query} />
              </span>
              <span>
                {item.tabLabel}
                {item.groupLabel && item.groupLabel !== item.tabLabel && ` · ${item.groupLabel}`}
              </span>
              {item.currentValue && (
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-[var(--theme-text-link)]">{item.currentValue}</span>
                  {item.defaultValue && <span>{t('settingsDefaultValue', { value: item.defaultValue })}</span>}
                </span>
              )}
              {item.conflict && <span className="text-[var(--theme-text-danger)]">{item.conflict}</span>}
            </span>
            <ChevronRight size={15} className="shrink-0 text-[var(--theme-text-tertiary)]" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={`${t('settingsRestoreDefault')} · ${item.label}`}
            title={t('settingsRestoreDefault')}
            disabled={Boolean(item.conflict)}
            onClick={() => {
              resetIndex.current = index;
              onReset(item.reset);
            }}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--theme-border-secondary)]/70 px-2.5 text-xs font-medium text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] disabled:opacity-50 @sm/changes:pointer-fine:min-h-9"
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span className="hidden @sm/changes:inline">{t('settingsRestoreDefault')}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
