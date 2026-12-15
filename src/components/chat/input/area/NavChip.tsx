import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { SUGGESTION_CHIP_ACTIVE_CLASS, SUGGESTION_CHIP_CLASS } from '@/constants/designTokens';
import { SuggestionIcon } from './SuggestionIcon';
import { focusChatInput } from '@/utils/chat-input/focus';

interface NavChipProps {
  /** SuggestionIcon icon name rendering before the label. */
  iconName: string;
  /** i18n key of the chip label. */
  labelKey: string;
  /** i18n key of the hint shown when the session has no matching media. */
  missingHintKey: string;
  hasMedia: boolean;
  isEnabled: boolean;
  onToggle: () => void;
  testId: string;
}

const NavChipComponent: React.FC<NavChipProps> = ({
  iconName,
  labelKey,
  missingHintKey,
  hasMedia,
  isEnabled,
  onToggle,
  testId,
}) => {
  const { t } = useI18n();
  if (!hasMedia && !isEnabled) return null;
  const label = t(labelKey);
  const title = hasMedia ? label : `${label} · ${t(missingHintKey)}`;

  return (
    <button
      type="button"
      onMouseDown={(event) => {
        // Prevent button from stealing focus from the chat input
        event.preventDefault();
      }}
      onClick={() => {
        onToggle();
        focusChatInput(0, { caret: 'end', retries: 4 });
      }}
      className={isEnabled ? SUGGESTION_CHIP_ACTIVE_CLASS : SUGGESTION_CHIP_CLASS}
      aria-label={label}
      aria-pressed={isEnabled}
      title={title}
      data-testid={testId}
    >
      <SuggestionIcon iconName={iconName} />
      <span>{label}</span>
    </button>
  );
};

export const NavChip = React.memo(NavChipComponent);
