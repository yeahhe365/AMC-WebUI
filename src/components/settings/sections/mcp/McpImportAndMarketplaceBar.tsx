import React from 'react';
import { AlertCircle, ChevronDown, Plus, Store } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import {
  SETTINGS_OUTLINE_BUTTON_CLASS,
  SETTINGS_PRIMARY_ACTION_BUTTON_CLASS,
  SETTINGS_SECONDARY_ACTION_BUTTON_CLASS,
} from '@/constants/buttonClasses';
import { SETTINGS_ERROR_NOTICE_CLASS } from '@/constants/designTokens';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { DialogTrigger } from '@/components/shared/Dialog';
import { MCP_INPUT_BASE_CLASSES } from './mcpSectionShared';
import { McpMarketplaceGrid } from './McpMarketplaceGrid';

interface McpImportAndMarketplaceBarProps {
  children: React.ReactNode;
  showImport: boolean;
  setShowImport: React.Dispatch<React.SetStateAction<boolean>>;
  showMarketplaces: boolean;
  setShowMarketplaces: React.Dispatch<React.SetStateAction<boolean>>;
  importJson: string;
  setImportJson: (value: string) => void;
  importError: string | null;
  setImportError: (error: string | null) => void;
  onImportConfirm: () => void;
}

export const McpImportAndMarketplaceBar: React.FC<McpImportAndMarketplaceBarProps> = ({
  children,
  showImport,
  setShowImport,
  showMarketplaces,
  setShowMarketplaces,
  importJson,
  setImportJson,
  importError,
  setImportError,
  onImportConfirm,
}) => {
  const { t } = useI18n();

  return (
    <div className="@container/mcp-actions space-y-3">
      <p className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">{t('settingsMcpDescription')}</p>
      <div className="grid grid-cols-2 gap-2 @min-[32rem]/mcp-actions:flex @min-[32rem]/mcp-actions:flex-wrap [&>button]:min-h-9 [&>button]:wrap-anywhere pointer-coarse:[&>button]:min-h-11">
        <DialogTrigger asChild>
          <button
            type="button"
            className={`${SETTINGS_PRIMARY_ACTION_BUTTON_CLASS} col-span-2 shrink-0 whitespace-nowrap`}
          >
            <Plus size={15} aria-hidden="true" />
            {t('settingsMcpAddServer')}
          </button>
        </DialogTrigger>
        <button
          type="button"
          onClick={() => setShowImport((prev) => !prev)}
          aria-expanded={showImport}
          title={t('settingsMcpImportHint')}
          className={`${SETTINGS_OUTLINE_BUTTON_CLASS} ${showImport ? 'bg-[var(--theme-bg-tertiary)]' : ''}`}
        >
          {t('settingsMcpImportJson')}
          <ChevronDown
            size={14}
            strokeWidth={2}
            className={`text-[var(--theme-text-tertiary)] ${showImport ? 'rotate-180' : ''}`}
            aria-hidden
          />
        </button>
        <button
          type="button"
          onClick={() => setShowMarketplaces((prev) => !prev)}
          className={SETTINGS_OUTLINE_BUTTON_CLASS}
          aria-expanded={showMarketplaces}
        >
          <Store size={13} strokeWidth={2} />
          {t('settingsMcpMarketplaces')}
        </button>
      </div>
      {showImport && (
        <div className="space-y-2">
          <textarea
            aria-label={t('settingsMcpImportJson')}
            value={importJson}
            onChange={(event) => setImportJson(event.target.value)}
            placeholder={`{\n  "mcpServers": {\n    "my-server": { "url": "https://example.com/mcp" }\n  }\n}`}
            className={`${MCP_INPUT_BASE_CLASSES} ${SETTINGS_INPUT_CLASS} min-h-[140px] resize-y font-mono text-xs`}
            spellCheck={false}
          />
          {importError && (
            <div
              role="alert"
              className={`${SETTINGS_ERROR_NOTICE_CLASS} flex items-start gap-2 p-3 text-xs leading-relaxed`}
            >
              <AlertCircle size={15} className="mt-0.5 shrink-0 text-[var(--theme-text-danger)]" aria-hidden="true" />
              <p className="min-w-0 wrap-anywhere">{importError}</p>
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onImportConfirm} className={SETTINGS_SECONDARY_ACTION_BUTTON_CLASS}>
              {t('settingsMcpImportConfirm')}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowImport(false);
                setImportError(null);
              }}
              className={SETTINGS_OUTLINE_BUTTON_CLASS}
            >
              {t('settingsMcpImportCancel')}
            </button>
          </div>
        </div>
      )}
      {showMarketplaces && <McpMarketplaceGrid />}
      <div className="pt-1">{children}</div>
    </div>
  );
};
