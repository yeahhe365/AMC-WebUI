import React from 'react';
import { CloudUpload } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { type FilesApiConfig, type AppSettings } from '@/types';
import { Toggle } from '@/components/shared/Toggle';
import { FILE_STRATEGY_TYPES } from '@/constants/settingsSearchCatalog';
import { SETTINGS_SECTION_CARD_CLASS, SETTINGS_SECTION_LABEL_CLASS } from '@/constants/designTokens';

interface FileStrategyControlProps {
  settings: AppSettings;
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const FileStrategyControl: React.FC<FileStrategyControlProps> = ({ settings, onUpdate }) => {
  const { t } = useI18n();
  const updateFileConfig = (key: keyof FilesApiConfig, enabled: boolean) => {
    onUpdate('filesApiConfig', { ...settings.filesApiConfig, [key]: enabled });
  };

  return (
    <section
      className={`${SETTINGS_SECTION_CARD_CLASS} @container/file-strategy`}
      data-settings-item="data-files-strategy"
    >
      <h3 className={`${SETTINGS_SECTION_LABEL_CLASS} mb-2 flex items-start gap-2`}>
        <CloudUpload size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" />
        <span className="min-w-0 wrap-anywhere">{t('settingsFilesApiTitle')}</span>
        <span className="shrink-0 text-nano font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-secondary)]">
          Gemini
        </span>
      </h3>
      <p className="mb-3 text-xs leading-relaxed text-[var(--theme-text-secondary)]">{t('settingsFilesApiDesc')}</p>
      <div className="grid gap-x-5 @min-[28rem]/file-strategy:grid-cols-2">
        {FILE_STRATEGY_TYPES.map(([key, labelKey]) => {
          const isFilesApiPreferred = settings.filesApiConfig[key];
          const mode = t(isFilesApiPreferred ? 'settingsFileStrategyPreferApi' : 'settingsFileStrategyPreferInline');
          const label = t(labelKey);
          const inputId = `settings-file-strategy-${key}`;
          return (
            <div
              key={key}
              data-settings-item={`data-files-strategy-${key}`}
              className="flex items-center justify-between gap-3 border-t border-[var(--theme-border-secondary)]/50 py-2.5 pointer-coarse:py-2"
            >
              <div className="min-w-0 space-y-0.5">
                <label htmlFor={inputId} className="block text-sm font-medium text-[var(--theme-text-primary)]">
                  {label}
                </label>
                <span className="block text-xs text-[var(--theme-text-secondary)]">{mode}</span>
              </div>
              <Toggle
                id={inputId}
                checked={isFilesApiPreferred}
                onChange={(enabled) => updateFileConfig(key, enabled)}
                ariaLabel={`${label} · ${mode}`}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
};
