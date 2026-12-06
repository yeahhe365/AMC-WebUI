import { Search } from 'lucide-react';
import type { Ref } from 'react';
import { SETTINGS_SEARCH_INPUT_CLASS } from '@/constants/designTokens';
import { useI18n } from '@/contexts/I18nContext';

interface ModelPickerSearchInputProps {
  inputRef?: Ref<HTMLInputElement>;
  listboxId: string;
  activeDescendantId?: string;
  value: string;
  onChange: (value: string) => void;
}

export function ModelPickerSearchInput({
  inputRef,
  listboxId,
  activeDescendantId,
  value,
  onChange,
}: ModelPickerSearchInputProps) {
  const { t } = useI18n();

  return (
    <div className="relative shrink-0 border-b border-[var(--theme-border-primary)] p-2">
      <Search
        size={15}
        className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[var(--theme-text-tertiary)]"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        className={`${SETTINGS_SEARCH_INPUT_CLASS} max-sm:text-base`}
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
  );
}
