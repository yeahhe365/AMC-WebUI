import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';

interface ApiKeyInputProps {
  apiKey: string | null;
  setApiKey: (value: string | null) => void;
  onFocus?: () => void;
  label?: string;
  placeholder?: string;
  helpText?: string;
  inputId?: string;
  serverManagedApi?: boolean;
  clearable?: boolean;
}

export const ApiKeyInput: React.FC<ApiKeyInputProps> = ({
  apiKey,
  setApiKey,
  onFocus,
  label,
  placeholder,
  helpText,
  inputId = 'api-key-input',
  serverManagedApi = false,
  clearable = false,
}) => {
  const { t } = useI18n();
  const [isFocused, setIsFocused] = useState(false);

  const helpId = `${inputId}-help`;

  // Visual blur effect for API key when not focused
  const apiKeyBlurClass =
    !isFocused && apiKey ? 'text-transparent [text-shadow:0_0_6px_var(--theme-text-primary)] tracking-widest' : '';
  const inputBaseClasses =
    'w-full py-2 px-3 rounded-lg border transition-all duration-200 focus:ring-2 focus:ring-offset-0 text-sm no-scrollbar md:custom-scrollbar font-mono';

  const lineCount = (apiKey || '').split('\n').length;
  const rows = Math.min(Math.max(lineCount, 1), 4);

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-medium text-[var(--theme-text-secondary)]">
          {label || t('settingsApiKey')}
        </label>
        {clearable && apiKey && (
          <button
            type="button"
            onClick={() => setApiKey(null)}
            aria-label={t('clear') + ' ' + label}
            className="shrink-0 rounded px-1 text-xs text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-danger)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
          >
            {t('clear')}
          </button>
        )}
      </div>
      <div className="relative">
        <textarea
          id={inputId}
          rows={rows}
          value={apiKey || ''}
          onChange={(event) => {
            setApiKey(event.target.value || null);
          }}
          onFocus={() => {
            setIsFocused(true);
            onFocus?.();
          }}
          onBlur={() => setIsFocused(false)}
          aria-describedby={helpId}
          className={`${inputBaseClasses} ${SETTINGS_INPUT_CLASS} resize-y min-h-[38px] ${apiKeyBlurClass}`}
          placeholder={placeholder || t('apiConfigKeyPlaceholder')}
          spellCheck={false}
        />
        {!isFocused && apiKey && (
          <div className="absolute top-2.5 right-3 pointer-events-none">
            <Check size={16} className="text-[var(--theme-text-success)]" strokeWidth={1.5} />
          </div>
        )}
      </div>
      <p id={helpId} className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">
        {serverManagedApi && <span className="block">{t('apiConfigServerManagedKeyHelp')}</span>}
        {helpText || t('settingsApiKeyHelpText')}
      </p>
    </div>
  );
};
