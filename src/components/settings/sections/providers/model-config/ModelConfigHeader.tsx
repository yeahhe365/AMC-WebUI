import React from 'react';
import { Info, Sliders, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { ProviderAvatar } from '@/components/settings/sections/providers/ProviderAvatar';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';
import type { TabType } from './useModelConfigLogic';

const MODEL_CONFIG_TABS = [
  { id: 'info', label: 'settingsModelConfigTabInfo', Icon: Info },
  { id: 'parameters', label: 'settingsModelConfigTabParams', Icon: Sliders },
] as const;

export interface ModelConfigHeaderProps {
  modelId: string;
  modelName?: string;
  name: string;
  id: string;
  tabsId: string;
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  onClose: () => void;
}

export const ModelConfigHeader: React.FC<ModelConfigHeaderProps> = ({
  modelId,
  modelName,
  name,
  id,
  tabsId,
  activeTab,
  setActiveTab,
  onClose,
}) => {
  const { t } = useI18n();
  const displayName = name || modelName || id || modelId;

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let nextTab: TabType;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        nextTab = activeTab === 'info' ? 'parameters' : 'info';
        break;
      case 'Home':
        nextTab = 'info';
        break;
      case 'End':
        nextTab = 'parameters';
        break;
      default:
        return;
    }
    event.preventDefault();
    setActiveTab(nextTab);
    event.currentTarget.ownerDocument.getElementById(`${tabsId}-${nextTab}`)?.focus();
  };

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Sliders size={18} className="shrink-0 text-[var(--theme-border-focus)]" />
          <h2 className="text-base font-semibold text-[var(--theme-text-primary)]">
            {t('settingsModelConfigTitle') || t('settingsModelParameters') || 'Model Configuration'}
          </h2>
          <span
            title={displayName}
            className="hidden min-w-0 flex-1 truncate text-xs text-[var(--theme-text-secondary)] [@media(max-height:480px)]:block"
          >
            {displayName}
          </span>
        </div>
        <button type="button" onClick={onClose} className={MODAL_CLOSE_BUTTON_CLASS} aria-label={t('close')}>
          <X size={16} />
        </button>
      </div>

      <div className="text-xs text-[var(--theme-text-secondary)] bg-[var(--theme-bg-secondary)]/60 px-3 py-2 rounded-xl border border-[var(--theme-border-secondary)]/30 flex items-center gap-2.5 flex-shrink-0 [@media(max-height:480px)]:hidden">
        <ProviderAvatar
          modelId={modelId}
          modelName={modelName}
          name={modelName || modelId}
          size={24}
          className="text-nano"
        />
        <div className="min-w-0 flex-1">
          <div
            className="line-clamp-2 font-semibold text-[var(--theme-text-primary)] wrap-anywhere"
            title={displayName}
          >
            {displayName}
          </div>
          <div className="font-mono text-micro opacity-75 truncate" title={id || modelId}>
            {id || modelId}
          </div>
        </div>
      </div>

      <div
        role="tablist"
        aria-label={t('settingsModelConfigTitle')}
        onKeyDown={handleTabKeyDown}
        className="flex shrink-0 border-b border-[var(--theme-border-secondary)]/40 text-sm font-medium"
      >
        {MODEL_CONFIG_TABS.map(({ id: tab, label, Icon }) => {
          const selected = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              id={`${tabsId}-${tab}`}
              aria-controls={`${tabsId}-panel`}
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(tab)}
              className={`flex cursor-pointer items-center gap-1.5 border-b-2 px-4 py-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-border-focus)] ${
                selected
                  ? 'border-[var(--theme-border-focus)] font-semibold text-[var(--theme-border-focus)]'
                  : 'border-transparent text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)]'
              }`}
            >
              <Icon size={13} aria-hidden="true" />
              <span>{t(label)}</span>
            </button>
          );
        })}
      </div>
    </>
  );
};
