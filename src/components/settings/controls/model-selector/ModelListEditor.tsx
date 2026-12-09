import React, { useState, useEffect } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { type ApiMode, type ModelOption } from '@/types';
import { ModelListEditorRow } from './ModelListEditorRow';
import { useI18n } from '@/contexts/I18nContext';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import {
  SETTINGS_INLINE_ACTION_BUTTON_CLASS,
  SETTINGS_OUTLINE_BUTTON_CLASS,
  SETTINGS_PRIMARY_ACTION_BUTTON_CLASS,
} from '@/constants/buttonClasses';

interface ModelListEditorProps {
  availableModels: ModelOption[];
  defaultModels?: ModelOption[];
  defaultApiMode?: ApiMode;
  showApiModeControls?: boolean;
  onSave: (models: ModelOption[]) => void;
  setIsEditingList: (value: boolean) => void;
}

type EditableModelField = 'id' | 'name' | 'isPinned' | 'apiMode';
type EditableModelRow = ModelOption & { _rowId: string };

const createRowId = () => `model-row-${Math.random().toString(36).slice(2, 10)}`;
const toEditableRows = (models: ModelOption[]): EditableModelRow[] =>
  models.map((model) => ({
    ...model,
    _rowId: createRowId(),
  }));

export const ModelListEditor: React.FC<ModelListEditorProps> = ({
  availableModels,
  defaultModels,
  defaultApiMode = 'gemini-native',
  showApiModeControls = false,
  onSave,
  setIsEditingList,
}) => {
  const { t } = useI18n();
  const [tempModels, setTempModels] = useState<EditableModelRow[]>(() => toEditableRows(availableModels));
  const [validationMessage, setValidationMessage] = useState('');
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  // Sync when entering edit mode (mounting) or parent updates
  useEffect(() => {
    setTempModels(toEditableRows(availableModels));
    setValidationMessage('');
  }, [availableModels]);

  const handleUpdateTempModel = (index: number, field: EditableModelField, value: ModelOption[EditableModelField]) => {
    const updated = [...tempModels];
    updated[index] = { ...updated[index], [field]: value };
    setTempModels(updated);
    setValidationMessage('');
  };

  const handleDeleteModel = (index: number) => {
    setTempModels((previousModels) => previousModels.filter((_, modelIndex) => modelIndex !== index));
    setValidationMessage('');
  };

  const handleAddModel = () => {
    setTempModels((previousModels) => [
      ...previousModels,
      {
        id: '',
        name: '',
        isPinned: false,
        apiMode: showApiModeControls ? defaultApiMode : undefined,
        _rowId: createRowId(),
      },
    ]);
    setValidationMessage('');
  };

  const handleConfirmResetDefaults = async () => {
    setValidationMessage('');
    if (defaultModels) {
      setTempModels(toEditableRows(defaultModels));
      return;
    }

    const { getDefaultModelOptions } = await import('@/utils/model/defaultModelOptions');
    setTempModels(toEditableRows(getDefaultModelOptions()));
  };

  const handleCancelEdit = () => {
    setValidationMessage('');
    setIsEditingList(false);
  };

  const handleSaveList = () => {
    const validModels: ModelOption[] = tempModels
      .map(({ _rowId, ...model }) => {
        const id = model.id.trim();
        return {
          ...model,
          id,
          name: model.name.trim() || id,
          isPinned: Boolean(model.isPinned),
          ...(showApiModeControls ? { apiMode: model.apiMode || defaultApiMode } : {}),
        };
      })
      .filter((model) => model.id !== '');

    if (validModels.length === 0) {
      setValidationMessage(t('settingsModelListRequiresModel'));
      return;
    }

    const hasProviderMetadata = validModels.some((model) => model.apiMode);
    const ids = validModels.map((model) =>
      hasProviderMetadata ? `${model.apiMode || defaultApiMode}:${model.id}` : model.id,
    );
    if (new Set(ids).size !== ids.length) {
      setValidationMessage(t('settingsModelListDuplicateIds'));
      return;
    }

    setValidationMessage('');
    onSave(validModels);
    setIsEditingList(false);
  };

  return (
    <>
      <div className="@container/model-editor overflow-hidden rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)]/50 animate-in fade-in slide-in-from-top-2 duration-200">
        <div className="custom-scrollbar max-h-[min(25rem,50dvh)] space-y-2 overflow-y-auto overscroll-contain p-2">
          {tempModels.map((model, modelIndex) => (
            <ModelListEditorRow
              key={model._rowId}
              model={model}
              index={modelIndex}
              showApiModeControls={showApiModeControls}
              onUpdate={handleUpdateTempModel}
              onDelete={handleDeleteModel}
            />
          ))}

          {tempModels.length === 0 && (
            <div className="p-4 text-center text-xs text-[var(--theme-text-secondary)] italic">
              {t('settingsNoModelsInList')}
            </div>
          )}
        </div>

        <div className="space-y-2 border-t border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/30 p-2.5">
          {validationMessage && (
            <p role="alert" className="text-xs text-[var(--theme-text-danger)]">
              {validationMessage}
            </p>
          )}
          <div className="grid gap-2 @min-[30rem]/model-editor:flex @min-[30rem]/model-editor:items-center @min-[30rem]/model-editor:justify-between">
            <div className="flex min-w-0 flex-wrap gap-2">
              <button type="button" onClick={handleAddModel} className={SETTINGS_INLINE_ACTION_BUTTON_CLASS}>
                <Plus size={14} /> {t('settingsAddModel')}
              </button>
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(true)}
                className={SETTINGS_OUTLINE_BUTTON_CLASS}
              >
                <RotateCcw size={14} /> {t('settingsResetModelList')}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button type="button" onClick={handleCancelEdit} className={SETTINGS_OUTLINE_BUTTON_CLASS}>
                {t('cancel')}
              </button>
              <button type="button" onClick={handleSaveList} className={SETTINGS_PRIMARY_ACTION_BUTTON_CLASS}>
                {t('settingsSaveModelList')}
              </button>
            </div>
          </div>
        </div>
      </div>
      <ConfirmationModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={handleConfirmResetDefaults}
        title={t('settingsResetModelList')}
        message={t('settingsResetModelListConfirm')}
        confirmLabel={t('settingsResetModelList')}
        cancelLabel={t('cancel')}
      />
    </>
  );
};
