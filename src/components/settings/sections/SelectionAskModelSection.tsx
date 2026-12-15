import React, { useMemo } from 'react';
import { TextSelect } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { GEMINI_PROVIDER_ID, type AppSettings, type ModelOption } from '@/types';
import { ModelPicker } from '@/components/shared/ModelPicker';
import { findSelectionAskModel, getSelectionAskModels } from '@/utils/text-selection/selectionAskModel';
import { SettingsRow } from '@/components/settings/SettingsRow';

export const SelectionAskModelSection: React.FC<{
  settings: AppSettings;
  onUpdate: (updates: Pick<AppSettings, 'selectionAskModelId' | 'selectionAskProviderId'>) => void;
  availableModels: ModelOption[];
}> = ({ settings, onUpdate, availableModels }) => {
  const { t } = useI18n();
  const models = useMemo(() => getSelectionAskModels(settings, availableModels), [settings, availableModels]);
  const selectedModel = findSelectionAskModel(settings, models);

  return (
    <section data-settings-item="selectionAskModel">
      <ModelPicker
        models={models}
        selectedId={selectedModel?.id ?? ''}
        selectedProviderId={selectedModel?.providerId ?? GEMINI_PROVIDER_ID}
        onSelect={(id, providerId) =>
          onUpdate({ selectionAskModelId: id, selectionAskProviderId: providerId ?? GEMINI_PROVIDER_ID })
        }
        renderTrigger={({ isOpen, onTriggerClick, selectedModel: pickerSelected, listboxId }) => (
          <SettingsRow
            icon={TextSelect}
            label={t('selectionAskModel')}
            value={pickerSelected ? pickerSelected.name : t('selectionAskModelNotConfigured')}
            onClick={onTriggerClick}
            className={isOpen ? '[&>svg:last-child]:-rotate-90' : '[&>svg:last-child]:rotate-90'}
            title={t('selectionAskModelDesc')}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-controls={isOpen ? listboxId : undefined}
          />
        )}
        dropdownClassName="w-full min-w-0 max-h-[360px]"
        dropdownMaxHeight={360}
      />
      {settings.selectionAskModelId && !selectedModel && (
        <p className="mt-2 text-xs text-[var(--theme-text-danger)]">{t('selectionAskModelUnavailable')}</p>
      )}
    </section>
  );
};
