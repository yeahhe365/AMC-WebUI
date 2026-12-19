import { useMemo, type FC } from 'react';
import { ChevronDown } from 'lucide-react';
import { GEMINI_PROVIDER_ID, type ModelOption, type ChatProviderId } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { useResponsiveValue } from '@/hooks/ui/useDevice';
import { GoogleSpinner } from '@/components/icons/GoogleSpinner';
import { ModelPicker } from '@/components/shared/ModelPicker';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';

const MODEL_TRIGGER_BUTTON_CLASS = `min-h-9 flex items-center gap-1 sm:gap-2 rounded-lg pl-1 pr-0.5 sm:px-3 hover:bg-[var(--theme-bg-tertiary)] aria-expanded:bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)] text-base transition-colors ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS} disabled:opacity-70 disabled:cursor-not-allowed min-w-0 flex-shrink pointer-coarse:min-h-11`;

interface HeaderModelSelectorProps {
  currentModelName?: string;
  availableModels: ModelOption[];
  selectedModelId: string;
  selectedProviderId?: ChatProviderId;
  onSelectModel: (modelId: string, providerId?: ChatProviderId) => void;
  isSwitchingModel: boolean;
  isLoading: boolean;
}

export const HeaderModelSelector: FC<HeaderModelSelectorProps> = ({
  currentModelName,
  availableModels,
  selectedModelId,
  selectedProviderId,
  onSelectModel,
  isSwitchingModel,
  isLoading,
}) => {
  const { t } = useI18n();
  const isNarrow = useResponsiveValue(true, false, 359);

  const abbreviatedModelName = useMemo(() => {
    if (!currentModelName) return '';
    if (currentModelName === t('loading')) return currentModelName;

    let name = currentModelName;
    const keepsGeminiPrefixOnDesktop = /^Gemini\s+(?:\d|Helium\b)/i.test(name);
    if (isNarrow || !keepsGeminiPrefixOnDesktop) name = name.replace(/^Gemini\s+/i, '');
    name = name.replace(/\s+Preview/i, '');
    name = name.replace(/\s+Latest/i, '');

    return name;
  }, [currentModelName, isNarrow, t]);

  const isSelectorDisabled = availableModels.length === 0 || isLoading || isSwitchingModel;

  return (
    <ModelPicker
      compact
      models={availableModels}
      selectedId={selectedModelId}
      selectedProviderId={selectedProviderId}
      onSelect={(id, providerId) => onSelectModel(id, providerId ?? GEMINI_PROVIDER_ID)}
      dropdownClassName="w-[calc(100vw-1rem)] sm:w-[344px]"
      dropdownMaxHeight={488}
      renderTrigger={({ isOpen, onTriggerClick, listboxId, activeDescendantId }) => (
        <div className="relative flex items-center gap-1 min-w-0 max-w-full">
          <button
            data-chat-model-trigger=""
            onClick={onTriggerClick}
            disabled={isSelectorDisabled}
            className={`${MODEL_TRIGGER_BUTTON_CLASS} max-w-full ${isSwitchingModel ? 'animate-pulse' : ''}`}
            title={`${t('headerModelSelectorTooltipCurrent')}: ${currentModelName}. ${t('headerModelSelectorTooltipAction')}`}
            aria-label={`${t('headerModelAriaLabelCurrent')}: ${currentModelName}. ${t('headerModelAriaLabelAction')}`}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-controls={isOpen ? listboxId : undefined}
            aria-activedescendant={isOpen ? activeDescendantId : undefined}
          >
            {!currentModelName && (
              <div className="flex items-center justify-center">
                <GoogleSpinner size={16} />
              </div>
            )}

            <span className="min-w-0 max-w-[220px] max-[360px]:max-w-30 font-semibold max-sm:line-clamp-2 max-sm:text-left max-sm:text-sm max-sm:leading-tight max-sm:tracking-tight max-sm:wrap-anywhere sm:truncate">
              {abbreviatedModelName}
            </span>
            <ChevronDown
              size={15}
              strokeWidth={2}
              aria-hidden
              className={`flex-shrink-0 text-[var(--theme-text-tertiary)] transition-transform duration-200 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      )}
    />
  );
};
