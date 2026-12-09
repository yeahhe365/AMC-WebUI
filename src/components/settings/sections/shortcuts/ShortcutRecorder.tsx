import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MoreHorizontal, Pencil, X, RotateCcw } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_KBD_KEY_CLASS } from '@/constants/designTokens';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS, SMALL_ICON_BUTTON_CLASS } from '@/constants/buttonClasses';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/shared/DropdownMenu';
import { formatShortcut, recordKeyCombination } from '@/utils/platform/keyboardShortcuts';

interface ShortcutRecorderProps {
  value: string;
  isPaused?: boolean;
  defaultValue: string;
  descriptionId?: string;
  onChange: (newValue: string) => void;
}

export const ShortcutRecorder: React.FC<ShortcutRecorderProps> = ({
  value,
  isPaused,
  defaultValue,
  descriptionId,
  onChange,
}) => {
  const { t } = useI18n();
  const [isRecording, setIsRecording] = useState(false);
  const [tempKey, setTempKey] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const displayValue = tempKey ?? value;
  const formattedKeys = formatShortcut(displayValue);

  const clearCommitTimer = useCallback(() => {
    if (commitTimerRef.current !== null) {
      clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearCommitTimer(), [clearCommitTimer]);

  useEffect(() => {
    if (!isRecording) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === 'Escape') {
        clearCommitTimer();
        setIsRecording(false);
        setTempKey(null);
        return;
      }

      const combo = recordKeyCombination(event);

      if (combo) {
        clearCommitTimer();
        setTempKey(combo);
        commitTimerRef.current = setTimeout(() => {
          commitTimerRef.current = null;
          onChange(combo);
          setIsRecording(false);
          setTempKey(null);
        }, 150);
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
        clearCommitTimer();
        setIsRecording(false);
        setTempKey(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('mousedown', handleMouseDown);

    return () => {
      clearCommitTimer();
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('mousedown', handleMouseDown);
    };
  }, [clearCommitTimer, isRecording, onChange]);

  const hasChanged = value !== defaultValue;
  const isBound = Boolean(displayValue);

  return (
    <div className="flex min-w-0 items-center gap-1 @min-[32rem]/shortcuts:justify-end">
      <button
        type="button"
        ref={buttonRef}
        onClick={() => setIsRecording(true)}
        className={`flex min-h-8 min-w-0 items-center gap-1.5 rounded-lg border border-[var(--theme-border-secondary)] px-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] ${
          isRecording
            ? 'bg-[var(--theme-bg-accent)]/10 text-[var(--theme-text-link)]'
            : 'bg-[var(--theme-bg-primary)] text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)]'
        }`}
        title={isRecording ? t('shortcutsPressKeys') : t('shortcutsClickRecord')}
        aria-describedby={descriptionId}
        aria-label={
          isRecording
            ? t('shortcutsRecording')
            : `${t('shortcutsClickRecord')} · ${formattedKeys.join(' + ') || t('shortcutsNone')}`
        }
      >
        {isRecording ? (
          <span className="font-medium wrap-anywhere">
            {tempKey ? formatShortcut(tempKey).join(' + ') : t('shortcutsRecording')}
          </span>
        ) : (
          <>
            <Pencil size={12} aria-hidden="true" className="shrink-0" />
            {isBound ? (
              <span className={`flex min-w-0 flex-wrap items-center gap-1 py-1 ${isPaused ? 'opacity-60' : ''}`}>
                {formattedKeys.map((keyName, keyIndex) => (
                  <kbd className={SETTINGS_KBD_KEY_CLASS} key={keyIndex}>
                    {keyName}
                  </kbd>
                ))}
              </span>
            ) : (
              <span>{t('shortcutsNone')}</span>
            )}
          </>
        )}
      </button>
      {(isBound || hasChanged) && !isRecording && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={t('shortcutsMoreActionsAria')}
              className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS}`}
            >
              <MoreHorizontal size={15} aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {isBound && (
              <DropdownMenuItem onSelect={() => onChange('')}>
                <X size={14} aria-hidden="true" />
                {t('shortcutsClear')}
              </DropdownMenuItem>
            )}
            {hasChanged && (
              <DropdownMenuItem onSelect={() => onChange(defaultValue)}>
                <RotateCcw size={14} aria-hidden="true" />
                {t('shortcutsResetDefault')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
};
