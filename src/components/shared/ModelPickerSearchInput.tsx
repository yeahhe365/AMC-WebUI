import { Search } from 'lucide-react';
import type { Ref } from 'react';
import { SETTINGS_SEARCH_INPUT_CLASS } from '@/constants/designTokens';
import { useI18n } from '@/contexts/I18nContext';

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
    <div className={`shrink-0 ${compact ? 'px-2.5 pt-2.5 pb-2' : 'border-b border-[var(--theme-border-primary)] p-2'}`}>
      <div className="relative">
        <Search
          size={15}
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-[var(--theme-text-tertiary)] ${compact ? 'left-2.5' : 'left-3'}`}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          autoFocus={autoFocus}
          type="text"
          role="combobox"
          className={`${
            compact
              ? 'h-9 w-full rounded-lg border border-transparent bg-[var(--theme-bg-tertiary)]/60 pl-8 pr-3 text-sm text-[var(--theme-text-primary)] outline-none placeholder:text-[var(--theme-text-tertiary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] focus:border-[var(--theme-border-focus)]/55 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:text-base'
              : SETTINGS_SEARCH_INPUT_CLASS
          }`}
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
      </div>
    </div>
  );
}
