import React from 'react';
import { Pin, PinOff, Trash2 } from 'lucide-react';
import { type ApiMode, type ModelOption } from '@/types';
import { getModelIcon } from '@/components/shared/ModelIcon';
import { useI18n } from '@/contexts/I18nContext';
import { SMALL_ICON_BUTTON_CLASS, SMALL_ICON_DANGER_BUTTON_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';

interface ModelListEditorRowProps {
  model: ModelOption;
  index: number;
  showApiModeControls?: boolean;
  onUpdate: (index: number, field: 'id' | 'name' | 'isPinned' | 'apiMode', value: string | boolean) => void;
  onDelete: (index: number) => void;
}

const providerOptions: Array<{ apiMode: ApiMode; labelKey: string; shortLabel: string }> = [
  { apiMode: 'gemini-native', labelKey: 'modelPickerProviderGemini', shortLabel: 'Gemini' },
  { apiMode: 'third-party', labelKey: 'modelPickerProviderThirdParty', shortLabel: 'Third-party' },
];

const MODEL_LIST_INPUT_CLASS = 'w-full min-h-8 rounded-md border px-2 py-1.5 text-xs focus:outline-none focus:ring-2';
const MODEL_LIST_LABEL_CLASS =
  'mb-1 block text-xs font-medium text-[var(--theme-text-secondary)] @min-[30rem]/model-editor:sr-only';

export const ModelListEditorRow: React.FC<ModelListEditorRowProps> = ({
  model,
  index,
  showApiModeControls = false,
  onUpdate,
  onDelete,
}) => {
  const { t } = useI18n();

  return (
    <div className="rounded-lg border border-[var(--theme-border-secondary)]/60 bg-[var(--theme-bg-primary)] p-2">
      <div className="flex items-start gap-2 @min-[30rem]/model-editor:items-center">
        <div className="flex size-7 shrink-0 items-center justify-center text-[var(--theme-text-secondary)]">
          {getModelIcon(model)}
        </div>
        <div className="grid min-w-0 flex-1 gap-2 @min-[30rem]/model-editor:grid-cols-2">
          <label className="min-w-0">
            <span className={MODEL_LIST_LABEL_CLASS}>{t('settingsModelConfigId')}</span>
            <input
              type="text"
              value={model.id}
              onChange={(event) => onUpdate(index, 'id', event.target.value)}
              placeholder={t('settingsModelIdPlaceholder')}
              autoCapitalize="none"
              spellCheck={false}
              className={`${MODEL_LIST_INPUT_CLASS} ${SETTINGS_INPUT_CLASS} font-mono`}
            />
          </label>
          <label className="min-w-0">
            <span className={MODEL_LIST_LABEL_CLASS}>{t('settingsModelConfigName')}</span>
            <input
              type="text"
              value={model.name}
              onChange={(event) => onUpdate(index, 'name', event.target.value)}
              placeholder={t('settingsModelNamePlaceholder')}
              className={`${MODEL_LIST_INPUT_CLASS} ${SETTINGS_INPUT_CLASS}`}
            />
          </label>
        </div>
        <div className="flex shrink-0 flex-col gap-1 @min-[30rem]/model-editor:flex-row">
          <button
            type="button"
            onClick={() => onUpdate(index, 'isPinned', !model.isPinned)}
            aria-label={t('settingsPinModel')}
            aria-pressed={Boolean(model.isPinned)}
            className={`${SMALL_ICON_BUTTON_CLASS} grid size-8 place-items-center ${
              model.isPinned ? 'bg-[var(--theme-bg-accent)]/10 text-[var(--theme-text-link)]' : ''
            }`}
            title={model.isPinned ? t('settingsPinnedModel') : t('settingsPinModel')}
          >
            {model.isPinned ? <Pin size={14} /> : <PinOff size={14} />}
          </button>
          <button
            type="button"
            onClick={() => onDelete(index)}
            className={`${SMALL_ICON_DANGER_BUTTON_CLASS} grid size-8 place-items-center`}
            title={t('settingsRemoveModel')}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {showApiModeControls && (
        <div className="ml-10 mt-2 inline-flex rounded-md border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)] p-0.5">
          {providerOptions.map((option) => {
            const isActive = model.apiMode === option.apiMode;

            return (
              <button
                type="button"
                key={option.apiMode}
                onClick={() => onUpdate(index, 'apiMode', option.apiMode)}
                aria-pressed={isActive}
                title={t(option.labelKey)}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--theme-bg-accent)] text-[var(--theme-text-accent)]'
                    : 'text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)]'
                }`}
              >
                {option.shortLabel}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
