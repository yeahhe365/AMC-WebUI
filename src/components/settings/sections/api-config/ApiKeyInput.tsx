import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { interpolate } from '@/i18n/interpolate';

interface ApiKeyInputProps {
  apiKey: string | null;
  setApiKey: (value: string | null) => void;
  onFocus?: () => void;
  label?: string;
  placeholder?: string;
  helpText?: string;
  inputId?: string;
  settingsItemId?: string;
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
  settingsItemId,
  serverManagedApi = false,
  clearable = false,
}) => {
  const { t } = useI18n();
  const [isFocused, setIsFocused] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  const helpId = `${inputId}-help`;
  const resolvedLabel = label || t('settingsApiKey');
  const isMultiLine = (apiKey || '').includes('\n');

  const apiKeyBlurClass =
    !isFocused && apiKey && showKey
      ? 'text-transparent [text-shadow:0_0_6px_var(--theme-text-primary)] tracking-widest'
      : '';
  const inputBaseClasses =
    'w-full py-2 px-3 rounded-lg border transition-all duration-200 focus:ring-2 focus:ring-offset-0 text-sm no-scrollbar md:custom-scrollbar font-mono';

  const lineCount = (apiKey || '').split('\n').length;
  const rows = Math.min(Math.max(lineCount, 1), 4);

  const toggleLabel = showKey ? t('settingsHidePassword') : t('settingsShowPassword');

  return (
    <div className="space-y-1.5" data-settings-item={settingsItemId}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-medium text-[var(--theme-text-secondary)]">
          {resolvedLabel}
        </label>
        {clearable && apiKey && (
          <button
            type="button"
            onClick={() => setIsClearConfirmOpen(true)}
            aria-label={t('clear') + ' ' + resolvedLabel}
            className="shrink-0 rounded px-1 text-xs text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-danger)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
          >
            {t('clear')}
          </button>
        )}
      </div>
      <div className="relative">
        {isMultiLine ? (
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
            className={`${inputBaseClasses} ${SETTINGS_INPUT_CLASS} block resize-y min-h-[38px] pr-10 ${apiKeyBlurClass}`}
            placeholder={placeholder || t('apiConfigKeyPlaceholder')}
            spellCheck={false}
          />
        ) : (
          <input
            id={inputId}
            type={showKey ? 'text' : 'password'}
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
            className={`${inputBaseClasses} ${SETTINGS_INPUT_CLASS} block h-[38px] pr-10 ${apiKeyBlurClass}`}
            placeholder={placeholder || t('apiConfigKeyPlaceholder')}
            spellCheck={false}
            autoComplete="off"
          />
        )}
        <button
          type="button"
          onClick={() => setShowKey((prev) => !prev)}
          aria-label={toggleLabel}
          title={toggleLabel}
          aria-pressed={showKey}
          className="absolute inset-y-0 right-1 my-auto grid size-8 place-items-center rounded-md text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2"
        >
          {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>
      <p id={helpId} className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">
        {serverManagedApi && <span className="block">{t('apiConfigServerManagedKeyHelp')}</span>}
        {helpText || t('settingsApiKeyHelpText')}
      </p>
      <ConfirmationModal
        isOpen={isClearConfirmOpen}
        onClose={() => setIsClearConfirmOpen(false)}
        onConfirm={() => {
          setIsClearConfirmOpen(false);
          setApiKey(null);
        }}
        title={t('settingsClearApiKeyConfirmTitle')}
        message={interpolate(t('settingsClearApiKeyConfirmMessage'), { label: resolvedLabel })}
        confirmLabel={t('clear')}
        isDanger
      />
    </div>
  );
};
