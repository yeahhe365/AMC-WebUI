import React, { useLayoutEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';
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
  const [showKey, setShowKey] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const fieldsRef = useRef<HTMLDivElement>(null);
  const pendingCaret = useRef<{ row: number; column: number } | null>(null);

  const helpId = `${inputId}-help`;
  const resolvedLabel = label || t('settingsApiKey');
  const lines = (apiKey ?? '').split(/\r\n?|\n/);
  const inputClass = `${SETTINGS_INPUT_CLASS} block w-full rounded-lg border py-2 pl-3 pr-10 font-mono text-sm transition-colors focus:ring-2 pointer-coarse:min-h-11 pointer-coarse:pr-12`;
  const toggleLabel = showKey ? t('settingsHidePassword') : t('settingsShowPassword');

  useLayoutEffect(() => {
    const caret = pendingCaret.current;
    if (!caret) return;
    pendingCaret.current = null;
    const field = fieldsRef.current?.querySelectorAll('input')[caret.row];
    field?.focus();
    field?.setSelectionRange(caret.column, caret.column);
  }, [apiKey]);

  // Password inputs discard line breaks, so split before the browser normalizes pasted text.
  const insertLines = (field: HTMLInputElement, row: number, text: string) => {
    const inserted = text.split(/\r\n?|\n/);
    const last = inserted.length - 1;
    pendingCaret.current = { row: row + last, column: inserted[last].length };
    inserted[0] = field.value.slice(0, field.selectionStart ?? 0) + inserted[0];
    inserted[last] += field.value.slice(field.selectionEnd ?? field.value.length);
    lines.splice(row, 1, ...inserted);
    setApiKey(lines.join('\n'));
  };

  return (
    <div className="space-y-1.5" data-settings-item={settingsItemId}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-medium text-[var(--theme-text-secondary)]">
          {resolvedLabel}
        </label>
        {clearable && apiKey && (
          <button
            type="button"
            onClick={() => setIsClearConfirmOpen(true)}
            aria-label={t('clear') + ' ' + resolvedLabel}
            className={`${SETTINGS_TOUCH_ICON_TARGET_CLASS} rounded px-1 text-xs text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-danger)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]`}
          >
            {t('clear')}
          </button>
        )}
      </div>
      <div
        ref={fieldsRef}
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setShowKey(false);
        }}
      >
        {showKey ? (
          <textarea
            id={inputId}
            rows={Math.min(lines.length, 4)}
            value={apiKey || ''}
            onChange={(event) => setApiKey(event.target.value || null)}
            onFocus={onFocus}
            aria-describedby={helpId}
            className={`${inputClass} custom-scrollbar resize-y`}
            placeholder={placeholder || t('apiConfigKeyPlaceholder')}
            spellCheck={false}
            autoComplete="off"
            wrap="off"
          />
        ) : (
          <div className="custom-scrollbar max-h-48 space-y-1 overflow-y-auto overscroll-contain">
            {lines.map((line, row) => (
              <input
                key={row}
                id={row === 0 ? inputId : undefined}
                aria-label={row === 0 ? undefined : `${resolvedLabel} ${row + 1}`}
                type="password"
                value={line}
                onChange={(event) => {
                  lines[row] = event.target.value;
                  setApiKey(lines.join('\n') || null);
                }}
                onPaste={(event) => {
                  const text = event.clipboardData.getData('text/plain');
                  if (!/[\r\n]/.test(text)) return;
                  event.preventDefault();
                  insertLines(event.currentTarget, row, text);
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  const field = event.currentTarget;
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    insertLines(field, row, '\n');
                  } else if (event.key === 'Backspace' && row > 0 && field.selectionEnd === 0) {
                    event.preventDefault();
                    pendingCaret.current = { row: row - 1, column: lines[row - 1].length };
                    lines.splice(row - 1, 2, lines[row - 1] + line);
                    setApiKey(lines.join('\n') || null);
                  }
                }}
                onFocus={onFocus}
                aria-describedby={helpId}
                className={`${inputClass} focus:ring-inset`}
                placeholder={placeholder || t('apiConfigKeyPlaceholder')}
                spellCheck={false}
                autoComplete="off"
              />
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => setShowKey((prev) => !prev)}
          aria-label={toggleLabel}
          title={toggleLabel}
          aria-pressed={showKey}
          className={`${SETTINGS_TOUCH_ICON_TARGET_CLASS} absolute right-1 top-[3px] size-8 rounded-md text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 pointer-coarse:top-0`}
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
