import React, { useState } from 'react';
import { Eraser, SquarePen } from 'lucide-react';
import { SettingsDisclosure } from '@/components/settings/SettingsDisclosure';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS, SMALL_ICON_BUTTON_CLASS } from '@/constants/buttonClasses';
import { useI18n } from '@/contexts/I18nContext';
import { TextEditorModal } from '@/components/modals/TextEditorModal';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';

const inputBaseClasses =
  'w-full p-2.5 border rounded-lg transition-all duration-200 focus:ring-2 focus:ring-offset-0 text-sm';

interface SystemPromptCardProps {
  localPrompt: string;
  setLocalPrompt: (prompt: string) => void;
  isSystemPromptSet: boolean;
  isSystemPromptExpanded: boolean;
  commitPromptIfNeeded: () => void;
  handleOpenExpand: () => void;
  handleCloseExpand: () => void;
  handleSaveExpanded: (newPrompt: string) => void;
  handleClearPrompt: () => void;
}

export const SystemPromptCard: React.FC<SystemPromptCardProps> = ({
  localPrompt,
  setLocalPrompt,
  isSystemPromptSet,
  isSystemPromptExpanded,
  commitPromptIfNeeded,
  handleOpenExpand,
  handleCloseExpand,
  handleSaveExpanded,
  handleClearPrompt,
}) => {
  const { t } = useI18n();
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  return (
    <>
      <SettingsDisclosure
        itemId="models-system-prompt"
        label={t('settingsSystemPrompt')}
        value={t(isSystemPromptSet ? 'settingsSystemPromptEnabled' : 'settingsSystemPromptUnset')}
      >
        <div>
          <textarea
            id="system-prompt-input"
            value={localPrompt}
            onChange={(event) => setLocalPrompt(event.target.value)}
            onBlur={commitPromptIfNeeded}
            rows={3}
            className={`${inputBaseClasses} ${SETTINGS_INPUT_CLASS} block resize-none leading-relaxed min-h-[112px] custom-scrollbar`}
            placeholder={t('chatBehaviorSystemPromptPlaceholder')}
            aria-label={t('settingsSystemPromptAria')}
          />
          <div className="flex items-center justify-end gap-1 py-1">
            {isSystemPromptSet && (
              <button
                type="button"
                onClick={() => setIsClearConfirmOpen(true)}
                className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} h-8 w-8 hover:text-[var(--theme-text-danger)] hover:bg-[var(--theme-bg-danger)]/10`}
                title={t('settingsClearSystemPrompt')}
                aria-label={t('settingsClearSystemPrompt')}
              >
                <Eraser size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenExpand}
              className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} h-8 w-8 hover:text-[var(--theme-text-link)]`}
              title={t('settingsExpandSystemPromptEditor')}
              aria-label={t('settingsExpandSystemPromptEditor')}
            >
              <SquarePen size={14} />
            </button>
          </div>
        </div>
      </SettingsDisclosure>

      <TextEditorModal
        isOpen={isSystemPromptExpanded}
        onClose={handleCloseExpand}
        title={t('settingsSystemPrompt')}
        value={localPrompt}
        onChange={handleSaveExpanded}
        placeholder={t('chatBehaviorSystemPromptPlaceholder')}
        confirmLabel={t('settingsSaveAndClose')}
      />

      <ConfirmationModal
        isOpen={isClearConfirmOpen}
        onClose={() => setIsClearConfirmOpen(false)}
        onConfirm={() => {
          setIsClearConfirmOpen(false);
          handleClearPrompt();
        }}
        title={t('settingsClearSystemPromptConfirmTitle')}
        message={t('settingsClearSystemPromptConfirmMessage')}
        confirmLabel={t('clear')}
        isDanger
      />
    </>
  );
};
