import { Search, X } from 'lucide-react';
import type { Ref } from 'react';
import { SETTINGS_SEARCH_INPUT_CLASS } from '@/constants/designTokens';
import { useI18n } from '@/contexts/I18nContext';
import surface from './ModelPickerSurface.module.css';

interface ModelPickerSearchInputProps {
  compact?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  autoFocus?: boolean;
  listboxId: string;
  activeDescendantId?: string;
  value: string;
  onChange: (value: string) => void;
}

export function ModelPickerSearchInput({
  compact = false,
  inputRef,
  autoFocus = false,
  listboxId,
  activeDescendantId,
  value,
  onChange,
}: ModelPickerSearchInputProps) {
  const { t } = useI18n();

  return (
    <div className={`shrink-0 ${compact ? 'px-2.5 pt-2.5 pb-1' : 'border-b border-[var(--theme-border-primary)] p-2'}`}>
      <div className="relative">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-tertiary)]"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          autoFocus={autoFocus}
          type="text"
          role="combobox"
          className={`${
            compact
              ? `${surface.search} h-10 w-full rounded-[10px] pl-10 pr-3 text-sm text-[var(--theme-text-primary)] outline-none placeholder:text-[var(--theme-text-tertiary)] transition-colors pointer-coarse:h-11 pointer-coarse:text-base`
              : SETTINGS_SEARCH_INPUT_CLASS
          } ${value ? 'pr-11!' : ''}`}
          placeholder={t('modelPickerSearch')}
          aria-label={t('modelPickerSearch')}
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-activedescendant={activeDescendantId}
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
        {value && (
          <button
            type="button"
            aria-label={t('historySearchClearAria')}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-lg text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-border-focus)] [@media(pointer:coarse)]:w-11"
            onMouseDown={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if (['Enter', ' ', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) event.stopPropagation();
            }}
            onClick={(event) => {
              event.currentTarget.parentElement?.querySelector('input')?.focus({ preventScroll: true });
              onChange('');
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
