import React, { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { GEMINI_PROVIDER_ID, type ModelOption } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/shared/Dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shared/Popover';
import { SettingsRow } from '@/components/settings/SettingsRow';
import { getModelDisplayName } from '@/utils/model/modelDisplayName';
import { ModelListView } from './model-selector/ModelListView';

const SHORT_VIEWPORT_QUERY = '(max-height: 480px)';

interface ModelSelectorProps {
  availableModels: ModelOption[];
  selectedModelId: string;
  selectedProviderId?: string;
  onSelectModel: (id: string, providerId: string) => void;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  availableModels,
  selectedModelId,
  selectedProviderId = GEMINI_PROVIDER_ID,
  onSelectModel,
}) => {
  const { t } = useI18n();
  const { window: targetWindow } = useWindowContext();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [usePickerDialog, setUsePickerDialog] = useState(() => targetWindow.matchMedia(SHORT_VIEWPORT_QUERY).matches);

  useEffect(() => {
    const query = targetWindow.matchMedia(SHORT_VIEWPORT_QUERY);
    const handleChange = () => setUsePickerDialog(query.matches);
    handleChange();
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, [targetWindow]);

  const selectedModel = availableModels.find(
    (model) => model.id === selectedModelId && (model.providerId ?? GEMINI_PROVIDER_ID) === selectedProviderId,
  );
  const Picker = usePickerDialog ? Dialog : Popover;
  const PickerTrigger = usePickerDialog ? DialogTrigger : PopoverTrigger;
  const modelList = (
    <ModelListView
      availableModels={availableModels}
      selectedModel={selectedModel}
      onSelectModel={(model) => {
        onSelectModel(model.id, model.providerId ?? GEMINI_PROVIDER_ID);
        setIsDropdownOpen(false);
      }}
    />
  );

  return (
    <Picker open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
      <PickerTrigger asChild>
        <SettingsRow
          data-settings-item="models-primary"
          data-testid="settings-change-model-button"
          label={t('settingsNewChatModel')}
          icon={Bot}
          value={
            <>
              <span data-testid="settings-default-model-name">
                {selectedModel?.name ||
                  getModelDisplayName(selectedModelId, availableModels) ||
                  t('appNoModelsAvailable')}
              </span>
              {selectedModel?.connectionName && (
                <span className="block text-xs text-[var(--theme-text-secondary)]">
                  {selectedModel.connectionName}
                  {selectedModel.unavailable && ` · ${t('thirdPartyConnectionUnavailable')}`}
                </span>
              )}
            </>
          }
          onKeyDown={(event) => {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
            event.preventDefault();
            setIsDropdownOpen(true);
          }}
        />
      </PickerTrigger>
      {usePickerDialog ? (
        <DialogContent
          data-testid="settings-model-dropdown"
          aria-describedby={undefined}
          closeLabel={t('close')}
          className="flex h-[calc(100dvh-2rem)] max-w-md flex-col p-0!"
        >
          <DialogTitle className="flex h-12 shrink-0 items-center px-4 pr-14 text-base">
            {t('settingsChangeModel')}
          </DialogTitle>
          {modelList}
        </DialogContent>
      ) : (
        <PopoverContent
          data-testid="settings-model-dropdown"
          aria-label={t('settingsChangeModel')}
          align="start"
          sideOffset={6}
          className="flex h-[min(24rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-1rem)] flex-col overflow-hidden p-0!"
        >
          {modelList}
        </PopoverContent>
      )}
    </Picker>
  );
};
