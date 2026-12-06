import React, { useId, useMemo, useRef, useState, type RefObject } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Modal } from '@/components/shared/Modal';
import { X, HelpCircle, Search, Check, Copy } from 'lucide-react';
import { CommandIcon } from '@/components/icons/CommandIcon';
import { type CommandInfo } from '@/types';
import { useCopyToClipboard } from '@/hooks/ui/useCopyToClipboard';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_SEARCH_INPUT_CLASS } from '@/constants/designTokens';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  commands: CommandInfo[];
  returnFocusRef?: RefObject<HTMLElement | null>;
}

const COPIED_COMMAND_FEEDBACK_MS = 1500;

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose, commands, returnFocusRef }) => {
  const { t } = useI18n();
  const titleId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCommand, setCopiedCommand] = useState<string | null>(null);
  const { copyToClipboard } = useCopyToClipboard();

  const filteredCommands = useMemo(() => {
    const lowerQuery = searchQuery.trim().toLowerCase();
    if (!lowerQuery) return commands;
    return commands.filter(
      (cmd) => cmd.name.toLowerCase().includes(lowerQuery) || cmd.description.toLowerCase().includes(lowerQuery),
    );
  }, [commands, searchQuery]);

  const handleCopy = (text: string) => {
    copyToClipboard(text);
    setCopiedCommand(text);
    setTimeout(() => setCopiedCommand(null), COPIED_COMMAND_FEEDBACK_MS);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      initialFocusRef={searchRef}
      returnFocusRef={returnFocusRef}
      contentClassName="flex max-h-[min(650px,calc(100dvh-1rem))] w-full min-w-0 max-w-2xl flex-col overflow-hidden rounded-xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-premium sm:max-h-[min(650px,calc(100dvh-2rem))]"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--theme-border-primary)] px-4 py-2.5 sm:py-3">
        <h2
          id={titleId}
          className="flex min-w-0 items-center gap-2 text-base font-semibold text-[var(--theme-text-primary)] sm:text-lg"
        >
          <HelpCircle size={18} aria-hidden="true" className="shrink-0 text-[var(--theme-text-tertiary)]" />
          {t('helpModalTitle')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className={MODAL_CLOSE_BUTTON_CLASS}
          aria-label={t('helpModalCloseAria')}
        >
          <X size={20} />
        </button>
      </div>

      <div className="shrink-0 px-4 pt-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-tertiary)]"
            size={16}
          />
          <input
            ref={searchRef}
            type="search"
            aria-label={t('helpModalSearchPlaceholder')}
            placeholder={t('helpModalSearchPlaceholder')}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            className={SETTINGS_SEARCH_INPUT_CLASS}
          />
        </div>
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:px-3">
        {filteredCommands.length > 0 ? (
          <ul className="flex flex-col">
            {filteredCommands.map((command) => (
              <li key={command.name}>
                <button
                  type="button"
                  onClick={() => handleCopy(command.name)}
                  className={`flex w-full min-w-0 items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-[var(--theme-bg-tertiary)]/70 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
                  title={t('helpModalCopyTitle')}
                >
                  <span aria-hidden="true" className="shrink-0 text-[var(--theme-text-tertiary)]">
                    <CommandIcon icon={command.icon || 'bot'} />
                  </span>
                  <span className="grid min-w-0 flex-1 gap-0.5 sm:grid-cols-[minmax(0,8rem)_minmax(0,1fr)] sm:items-baseline sm:gap-3">
                    <code className="font-mono text-sm font-medium text-[var(--theme-text-primary)] [overflow-wrap:anywhere]">
                      {command.name}
                    </code>
                    <span className="text-xs leading-snug text-[var(--theme-text-secondary)] [overflow-wrap:anywhere] sm:text-sm">
                      {command.description}
                    </span>
                  </span>
                  {copiedCommand === command.name ? (
                    <Check size={14} aria-hidden="true" className="shrink-0 text-[var(--theme-text-success)]" />
                  ) : (
                    <Copy size={14} aria-hidden="true" className="shrink-0 text-[var(--theme-text-tertiary)]" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-3 py-8 text-center text-sm text-[var(--theme-text-secondary)]">
            {t('helpModalNoResults')}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-[var(--theme-border-secondary)] px-4 py-2 text-center">
        <p className="text-xs text-[var(--theme-text-tertiary)]">{t('helpModalTip')}</p>
      </div>
    </Modal>
  );
};
