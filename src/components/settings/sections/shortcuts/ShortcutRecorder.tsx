import React, { useState, useEffect, useEffectEvent, useRef, useCallback } from 'react';
import { MoreHorizontal, Pencil, X, RotateCcw } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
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
  actionLabel: string;
  value: string;
  isPaused?: boolean;
  defaultValue: string;
  descriptionId?: string;
  onChange: (newValue: string) => void;
}

export const ShortcutRecorder: React.FC<ShortcutRecorderProps> = ({
  actionLabel,
  value,
  isPaused,
  defaultValue,
  descriptionId,
  onChange,
}) => {
  const { t } = useI18n();
  const { window: targetWindow } = useWindowContext();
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

  const cancelRecording = useCallback(() => {
    clearCommitTimer();
    setIsRecording(false);
    setTempKey(null);
  }, [clearCommitTimer]);

  const commitShortcut = useEffectEvent((combo: string) => onChange(combo));

  useEffect(() => {
    if (!isRecording) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === 'Escape') {
        cancelRecording();
        return;
      }

      const combo = recordKeyCombination(event);

      if (combo) {
        clearCommitTimer();
        setTempKey(combo);
        commitTimerRef.current = setTimeout(() => {
          commitTimerRef.current = null;
          commitShortcut(combo);
          setIsRecording(false);
          setTempKey(null);
        }, 150);
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
        cancelRecording();
      }
    };

    targetWindow.addEventListener('keydown', handleKeyDown, { capture: true });
    targetWindow.addEventListener('pointerdown', handlePointerDown, { capture: true });
    targetWindow.addEventListener('blur', cancelRecording);

    return () => {
      clearCommitTimer();
      targetWindow.removeEventListener('keydown', handleKeyDown, { capture: true });
      targetWindow.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      targetWindow.removeEventListener('blur', cancelRecording);
    };
  }, [cancelRecording, clearCommitTimer, isRecording, targetWindow]);

  const hasChanged = value !== defaultValue;
  const isBound = Boolean(displayValue);
  const action = isRecording ? t('cancel') : t('shortcutsClickRecord');
  const keyLabel = isRecording ? t('shortcutsRecording') : formattedKeys.join(' + ') || t('shortcutsNone');

  return (
    <div className="contents min-w-0 items-center justify-end gap-1 @min-[32rem]/shortcuts:flex">
      <button
        type="button"
        ref={buttonRef}
        onClick={() => (isRecording ? cancelRecording() : setIsRecording(true))}
        className={`col-start-1 row-start-2 flex min-h-8 min-w-0 max-w-full items-center justify-self-start gap-1.5 rounded-lg pointer-coarse:min-h-11 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] @min-[32rem]/shortcuts:px-1 ${
          isRecording
            ? 'bg-[var(--theme-bg-accent)]/10 text-[var(--theme-text-link)]'
            : 'bg-[var(--theme-bg-primary)] text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)]'
        }`}
        title={action}
        aria-pressed={isRecording}
        aria-describedby={descriptionId}
        aria-label={`${actionLabel} · ${action} · ${keyLabel}`}
      >
        {isRecording ? (
          <>
            <span className="px-1 font-medium wrap-anywhere">
              {tempKey ? formatShortcut(tempKey).join(' + ') : t('shortcutsRecording')}
            </span>
            <X size={14} className="mr-1 shrink-0" aria-hidden="true" />
          </>
        ) : (
          <>
            {isBound ? (
              <span
                className={`flex min-w-0 flex-wrap items-center gap-1 py-1 [&>kbd]:text-xs ${isPaused ? 'opacity-60' : ''}`}
              >
                {formattedKeys.map((keyName, keyIndex) => (
                  <kbd className={SETTINGS_KBD_KEY_CLASS} key={keyIndex}>
                    {keyName}
                  </kbd>
                ))}
              </span>
            ) : (
              <span>{t('shortcutsNone')}</span>
            )}
            <Pencil size={12} aria-hidden="true" className="shrink-0 text-[var(--theme-text-tertiary)]" />
          </>
        )}
      </button>
      {(isBound || hasChanged) && !isRecording && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`${actionLabel} · ${t('shortcutsMoreActionsAria')}`}
              className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} col-start-2 row-start-1 row-span-2`}
            >
              <MoreHorizontal size={15} aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="max-w-[calc(100vw-1rem)] pointer-coarse:[&>[role=menuitem]]:min-h-11"
          >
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
