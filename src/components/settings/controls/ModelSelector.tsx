import React, { useEffect, useId, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { type ApiMode, type ModelOption } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/shared/Dialog';
import { getModelIcon } from '@/components/shared/ModelIcon';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shared/Popover';
import { ModelSelectorHeader } from './model-selector/ModelSelectorHeader';
import { ModelListEditor } from './model-selector/ModelListEditor';
import { ModelListView } from './model-selector/ModelListView';

const SHORT_VIEWPORT_QUERY = '(max-height: 480px)';

interface ModelSelectorProps {
  availableModels: ModelOption[];
  selectedModelId: string;
  selectedApiMode?: ApiMode;
  onSelectModel: (id: string, apiMode?: ApiMode) => void;
  setAvailableModels: (models: ModelOption[]) => void;
  defaultModels?: ModelOption[];
  defaultApiMode?: ApiMode;
  /** Badge text for the selected model; see ModelCatalogList.activeBadgeLabel. */
  activeBadgeLabel?: string;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  availableModels,
  selectedModelId,
  selectedApiMode,
  onSelectModel,
  setAvailableModels,
  defaultModels,
  defaultApiMode,
  activeBadgeLabel,
}) => {
  const { t } = useI18n();
  const { window: targetWindow } = useWindowContext();
  const dropdownId = useId();
  const [isEditingList, setIsEditingList] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [usePickerDialog, setUsePickerDialog] = useState(() => targetWindow.matchMedia(SHORT_VIEWPORT_QUERY).matches);

  useEffect(() => {
    const query = targetWindow.matchMedia(SHORT_VIEWPORT_QUERY);
    const handleChange = () => setUsePickerDialog(query.matches);
    handleChange();
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, [targetWindow]);

  const isProviderAwareList =
    availableModels.some((model) => model.apiMode === 'third-party') ||
    !!defaultModels?.some((model) => model.apiMode === 'third-party');

  const selectedModel = useMemo(() => {
    return (
      availableModels.find(
        (model) =>
          model.id === selectedModelId && (!selectedApiMode || !model.apiMode || model.apiMode === selectedApiMode),
      ) || availableModels.find((model) => model.id === selectedModelId)
    );
  }, [availableModels, selectedModelId, selectedApiMode]);

  const handleSelectModel = (id: string, apiMode?: ApiMode) => {
    onSelectModel(id, apiMode);
    setIsDropdownOpen(false);
  };

  const Picker = usePickerDialog ? Dialog : Popover;
  const PickerTrigger = usePickerDialog ? DialogTrigger : PopoverTrigger;
  const modelList = (
    <ModelListView
      availableModels={availableModels}
      selectedModelId={selectedModelId}
      selectedApiMode={selectedApiMode}
      onSelectModel={handleSelectModel}
      activeBadgeLabel={activeBadgeLabel}
    />
  );

  return (
    <div className="space-y-4">
      <ModelSelectorHeader
        isEditingList={isEditingList}
        setIsEditingList={(editing) => {
          setIsEditingList(editing);
          if (editing) {
            setIsDropdownOpen(false);
          }
        }}
      />

      {isEditingList ? (
        <ModelListEditor
          availableModels={availableModels}
          defaultModels={defaultModels}
          defaultApiMode={defaultApiMode}
          showApiModeControls={isProviderAwareList}
          onSave={setAvailableModels}
          setIsEditingList={setIsEditingList}
        />
      ) : (
        <div data-testid="settings-selected-model-card" className="@container/selected-model">
          <Picker open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
            <PickerTrigger asChild>
              <button
                type="button"
                data-testid="settings-change-model-button"
                aria-label={t('settingsChangeModel')}
                aria-describedby={`${dropdownId}-model-name`}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
                  event.preventDefault();
                  setIsDropdownOpen(true);
                }}
                className="group flex w-full cursor-pointer select-none flex-col items-stretch justify-between gap-3 rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)]/30 p-3 text-left transition-colors hover:bg-[var(--theme-bg-input)]/50 focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] @min-[20rem]/selected-model:flex-row @min-[20rem]/selected-model:items-center"
              >
                <span className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--theme-border-secondary)]/50 bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)]">
                    {getModelIcon(selectedModel ?? { id: selectedModelId, name: selectedModelId })}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        id={`${dropdownId}-model-name`}
                        data-testid="settings-default-model-name"
                        className="min-w-0 text-sm font-semibold text-[var(--theme-text-primary)] wrap-anywhere"
                      >
                        {selectedModel?.name || selectedModelId || t('appNoModelsAvailable')}
                      </span>
                      <span
                        data-testid="settings-default-model-badge"
                        className="max-w-full rounded-full border border-[var(--theme-text-link)]/30 bg-[var(--theme-text-link)]/15 px-1.5 py-0.5 text-[10px] font-medium text-[var(--theme-text-link)] wrap-anywhere"
                      >
                        {activeBadgeLabel ?? t('settingsDefaultModelBadge')}
                      </span>
                    </span>
                    <span className="mt-0.5 block font-mono text-xs text-[var(--theme-text-tertiary)] wrap-anywhere">
                      {selectedModel?.apiMode && selectedModel.apiMode !== 'gemini-native' ? (
                        <span className="capitalize">
                          {selectedModel.apiMode}: {selectedModelId}
                        </span>
                      ) : (
                        selectedModelId
                      )}
                    </span>
                  </span>
                </span>

                <span className="flex max-w-full shrink-0 items-center gap-1.5 self-end rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] px-2.5 py-1.5 text-xs font-medium text-[var(--theme-text-primary)] group-hover:bg-[var(--theme-bg-tertiary)] @min-[20rem]/selected-model:max-w-[45%] @min-[20rem]/selected-model:self-auto">
                  <span>{t('settingsChangeModel')}</span>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={`shrink-0 text-[var(--theme-text-secondary)] transition-transform duration-200 ${
                      isDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>
            </PickerTrigger>
            {usePickerDialog ? (
              <DialogContent
                data-testid="settings-model-dropdown"
                aria-describedby={undefined}
                closeLabel={t('close')}
                className="flex max-h-[calc(100dvh-2rem)] max-w-md flex-col p-0!"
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
                className="flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-1rem)] flex-col overflow-hidden p-0!"
              >
                {modelList}
              </PopoverContent>
            )}
          </Picker>
        </div>
      )}
    </div>
  );
};
