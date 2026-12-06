import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Bot, Maximize2 } from 'lucide-react';
import { SMALL_ICON_BUTTON_CLASS } from '@/constants/buttonClasses';

interface ScenarioSystemPromptProps {
  value: string;
  onChange: (value: string) => void;
  onExpand: () => void;
  readOnly: boolean;
}

export const ScenarioSystemPrompt: React.FC<ScenarioSystemPromptProps> = ({ value, onChange, onExpand, readOnly }) => {
  const { t } = useI18n();
  return (
    <div className="hidden md:flex w-80 border-r border-[var(--theme-border-secondary)] flex-col bg-[var(--theme-bg-secondary)] flex-shrink-0">
      <div className="shrink-0 border-b border-[var(--theme-border-secondary)]/50 p-4 [@media(max-height:480px)]:py-2.5">
        <label className="text-xs font-bold uppercase tracking-wider text-[var(--theme-text-tertiary)] flex items-center justify-between mb-2">
          <span className="flex items-center gap-2">
            <Bot size={14} /> {t('scenariosSystemPromptLabel')}
          </span>
          <button
            onClick={onExpand}
            className={`${SMALL_ICON_BUTTON_CLASS} p-1 rounded hover:text-[var(--theme-text-link)]`}
            title={t('expand')}
          >
            <Maximize2 size={12} />
          </button>
        </label>
        <p className="mb-3 text-xs text-[var(--theme-text-tertiary)] [@media(max-height:480px)]:mb-0">
          {t('scenariosSystemPromptHelp')}
        </p>
      </div>
      <textarea
        value={value}
        onChange={(event) => !readOnly && onChange(event.target.value)}
        placeholder={t('scenariosSystemPromptPlaceholder')}
        className="custom-scrollbar min-h-0 w-full flex-1 resize-none border-none bg-transparent p-4 font-mono text-sm leading-relaxed text-[var(--theme-text-primary)] outline-none transition-colors placeholder:text-[var(--theme-text-tertiary)] focus:bg-[var(--theme-bg-input)]/50"
        readOnly={readOnly}
      />
    </div>
  );
};
