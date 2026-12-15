import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Bot, Maximize2 } from 'lucide-react';
import { SMALL_ICON_BUTTON_CLASS, SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';

interface ScenarioSystemPromptProps {
  value: string;
  onChange: (value: string) => void;
  onExpand: () => void;
  readOnly: boolean;
  fullWidth: boolean;
  description?: string;
}

export const ScenarioSystemPrompt: React.FC<ScenarioSystemPromptProps> = ({
  value,
  onChange,
  onExpand,
  readOnly,
  fullWidth,
  description,
}) => {
  const { t } = useI18n();
  return (
    <div
      className={
        fullWidth
          ? 'mx-auto flex min-h-0 w-full max-w-prose flex-1 flex-col'
          : 'hidden md:flex w-80 border-r border-[var(--theme-border-secondary)] flex-col bg-[var(--theme-bg-secondary)] flex-shrink-0'
      }
    >
      <div className="shrink-0 border-b border-[var(--theme-border-secondary)]/50 px-4 py-3 [@media(max-height:480px)]:py-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="scenario-system-prompt"
            className="flex items-center gap-2 text-sm font-semibold text-[var(--theme-text-primary)]"
          >
            <Bot size={14} /> {t('scenariosSystemPromptLabel')}
          </label>
          <button
            onClick={onExpand}
            className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} -mr-1.5`}
            title={t('expand')}
            aria-label={t('expand')}
          >
            <Maximize2 size={16} />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">
          {readOnly ? description : t('scenariosSystemPromptHelp')}
        </p>
      </div>
      <textarea
        id="scenario-system-prompt"
        value={value}
        onChange={(event) => !readOnly && onChange(event.target.value)}
        placeholder={t('scenariosSystemPromptPlaceholder')}
        className={`custom-scrollbar min-h-0 w-full flex-1 resize-none border-none bg-transparent p-4 text-sm leading-relaxed text-[var(--theme-text-primary)] transition-colors placeholder:text-[var(--theme-text-tertiary)] ${FOCUS_VISIBLE_RING_INSET_CLASS} ${fullWidth ? '' : 'font-mono focus:bg-[var(--theme-bg-input)]/50'}`}
        readOnly={readOnly}
      />
    </div>
  );
};
