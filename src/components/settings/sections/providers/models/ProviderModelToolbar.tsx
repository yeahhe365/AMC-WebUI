import React from 'react';
import {
  ChevronsUpDown,
  Search,
  ListChecks,
  Activity,
  RefreshCw,
  Plus,
  RotateCcw,
  Loader2,
  Square,
  X,
} from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';

export type ModelCapabilityTab =
  'all' | 'text' | 'vision' | 'thinking' | 'image' | 'embedding' | 'audio' | 'music' | 'free';

const TOOLBAR_TARGET_CLASS = `grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors [@media(pointer:fine)]:size-8 ${FOCUS_VISIBLE_RING_INSET_CLASS}`;
const TOOLBAR_IDLE_CLASS =
  'text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)]';

interface CapabilityTabDef {
  id: ModelCapabilityTab;
  labelKey: string;
}

const CAPABILITY_TABS: CapabilityTabDef[] = [
  { id: 'all', labelKey: 'thirdPartyCapabilityAll' },
  { id: 'text', labelKey: 'thirdPartyCapabilityText' },
  { id: 'vision', labelKey: 'thirdPartyCapabilityVision' },
  { id: 'thinking', labelKey: 'thirdPartyCapabilityThinking' },
  { id: 'image', labelKey: 'thirdPartyCapabilityImage' },
  { id: 'embedding', labelKey: 'thirdPartyCapabilityEmbedding' },
  { id: 'audio', labelKey: 'thirdPartyCapabilityAudio' },
  { id: 'music', labelKey: 'thirdPartyCapabilityMusic' },
  { id: 'free', labelKey: 'thirdPartyCapabilityFree' },
];

export interface ProviderModelToolbarProps {
  modelsCount: number;
  activeCapabilityTab: ModelCapabilityTab;
  onSelectCapabilityTab: (tab: ModelCapabilityTab) => void;
  capabilityCounts: Record<ModelCapabilityTab, number>;
  onToggleCollapseAll: () => void;
  isSearchOpen: boolean;
  onToggleSearchOpen: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isBatchMode: boolean;
  onToggleBatchMode: () => void;
  hasSelectedBatch: boolean;
  isCheckingBatch: boolean;
  batchProgress: { completed: number; total: number } | null;
  onProbeAll: () => void;
  onStopProbe: () => void;
  onSyncModels?: () => void;
  syncButtonRef?: React.Ref<HTMLButtonElement>;
  isSyncingModels?: boolean;
  onOpenAddModel: () => void;
  onResetDefaultModels?: () => void;
}

export const ProviderModelToolbar: React.FC<ProviderModelToolbarProps> = ({
  modelsCount,
  activeCapabilityTab,
  onSelectCapabilityTab,
  capabilityCounts,
  onToggleCollapseAll,
  isSearchOpen,
  onToggleSearchOpen,
  searchQuery,
  onSearchChange,
  isBatchMode,
  onToggleBatchMode,
  hasSelectedBatch,
  isCheckingBatch,
  batchProgress,
  onProbeAll,
  onStopProbe,
  onSyncModels,
  syncButtonRef,
  isSyncingModels = false,
  onOpenAddModel,
  onResetDefaultModels,
}) => {
  const { t } = useI18n();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 whitespace-nowrap">
          <span className="text-sm font-semibold text-[var(--theme-text-primary)]">
            {t('thirdPartyModelsLabel') || 'Models'}
          </span>
          <button
            type="button"
            onClick={onToggleCollapseAll}
            className={`${TOOLBAR_TARGET_CLASS} ${TOOLBAR_IDLE_CLASS}`}
            aria-label={t('thirdPartyToggleCollapseAll')}
            title={t('thirdPartyToggleCollapseAll') || 'Toggle collapse all'}
          >
            <ChevronsUpDown size={14} />
          </button>
          <button
            type="button"
            onClick={onToggleSearchOpen}
            aria-label={t('thirdPartySearchModels')}
            aria-expanded={isSearchOpen}
            className={`${TOOLBAR_TARGET_CLASS} ${
              isSearchOpen || searchQuery
                ? 'text-[var(--theme-border-focus)] bg-[var(--theme-border-focus)]/10'
                : TOOLBAR_IDLE_CLASS
            }`}
            title={t('thirdPartySearchModels') || 'Search models'}
          >
            <Search size={14} />
          </button>
          <button
            type="button"
            onClick={onToggleBatchMode}
            aria-label={t('thirdPartyBatchManage')}
            aria-pressed={isBatchMode}
            className={`${TOOLBAR_TARGET_CLASS} ${
              isBatchMode || hasSelectedBatch
                ? 'text-[var(--theme-border-focus)] bg-[var(--theme-border-focus)]/10'
                : TOOLBAR_IDLE_CLASS
            }`}
            title={t('thirdPartyBatchManage') || 'Batch management'}
          >
            <ListChecks size={14} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
          {isCheckingBatch ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-medium text-amber-600 dark:text-amber-400">
              <Loader2 size={13} className="animate-spin" />
              <span>
                {t('thirdPartyProbingProgress', {
                  completed: batchProgress?.completed ?? 0,
                  total: batchProgress?.total ?? 0,
                }) || `Testing ${batchProgress?.completed ?? 0} / ${batchProgress?.total ?? 0}`}
              </span>
              <button
                type="button"
                onClick={onStopProbe}
                className="ml-1 p-0.5 rounded hover:bg-amber-500/20 transition-colors cursor-pointer"
                title={t('thirdPartyAbortProbe') || 'Abort test'}
              >
                <Square size={11} className="fill-current" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onProbeAll}
              disabled={modelsCount === 0}
              className={`flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--theme-border-secondary)]/70 bg-[var(--theme-bg-secondary)]/50 px-2.5 text-xs font-medium text-[var(--theme-text-primary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] disabled:opacity-50 [@media(pointer:fine)]:min-h-8 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
              title={t('thirdPartyProbeAllTooltip') || 'Test all models'}
            >
              <Activity size={13} className="text-emerald-500" />
              <span>{t('thirdPartyProbe') || 'Test'}</span>
            </button>
          )}

          {onSyncModels && (
            <button
              ref={syncButtonRef}
              type="button"
              onClick={onSyncModels}
              disabled={isSyncingModels || isCheckingBatch}
              aria-haspopup="dialog"
              title={t('thirdPartySyncModelsTooltip') || 'Fetch remote models via /v1/models endpoint'}
              className={`flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--theme-border-secondary)]/70 bg-[var(--theme-bg-secondary)]/50 px-2.5 text-xs font-medium text-[var(--theme-text-primary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] disabled:opacity-60 [@media(pointer:fine)]:min-h-8 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
            >
              <RefreshCw size={13} className={isSyncingModels ? 'animate-spin text-blue-500' : ''} />
              <span>
                {isSyncingModels
                  ? t('thirdPartySyncingModels') || 'Fetching...'
                  : t('thirdPartySyncModels') || 'Fetch Models'}
              </span>
            </button>
          )}

          {onResetDefaultModels && (
            <button
              type="button"
              onClick={onResetDefaultModels}
              disabled={isCheckingBatch}
              className={`${TOOLBAR_TARGET_CLASS} ${TOOLBAR_IDLE_CLASS} border border-[var(--theme-border-secondary)]/70 disabled:opacity-50`}
              aria-label={t('thirdPartyResetDefaultModelsTooltip')}
              title={t('thirdPartyResetDefaultModelsTooltip') || '恢复官方预设模型列表'}
            >
              <RotateCcw size={14} />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAddModel}
            className={`${TOOLBAR_TARGET_CLASS} ${TOOLBAR_IDLE_CLASS} border border-[var(--theme-border-secondary)]/70`}
            aria-label={t('thirdPartyManualAddModel')}
            title={t('thirdPartyManualAddModel') || 'Add model manually'}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {modelsCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs select-none">
          {CAPABILITY_TABS.filter(
            (tab) => tab.id === 'all' || tab.id === activeCapabilityTab || capabilityCounts[tab.id] > 0,
          ).map((tab) => {
            const isActive = activeCapabilityTab === tab.id;
            const count = capabilityCounts[tab.id] ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectCapabilityTab(tab.id)}
                aria-pressed={isActive}
                className={`flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border px-1.5 text-xs font-medium whitespace-nowrap transition-colors @min-[28rem]/model-catalog:gap-1.5 @min-[28rem]/model-catalog:px-2.5 [@media(pointer:fine)]:min-h-8 ${FOCUS_VISIBLE_RING_INSET_CLASS} ${
                  isActive
                    ? 'border-[var(--theme-border-focus)]/35 bg-[var(--theme-bg-accent)]/12 text-[var(--theme-text-primary)]'
                    : 'border-[var(--theme-border-secondary)]/60 bg-[var(--theme-bg-secondary)]/60 text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-secondary)] hover:text-[var(--theme-text-primary)]'
                }`}
              >
                <span>{t(tab.labelKey) || tab.id}</span>
                <span
                  className={`rounded-full px-1 py-0.2 text-[10px] tabular-nums @min-[28rem]/model-catalog:px-1.5 ${
                    isActive
                      ? 'bg-[var(--theme-bg-accent)]/12 font-semibold'
                      : 'bg-[var(--theme-bg-primary)] text-[var(--theme-text-secondary)]/80'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {isSearchOpen && (
        <div className="relative animate-in fade-in duration-100">
          <Search
            size={13}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-text-secondary)]/60 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={t('thirdPartyFilterModelPlaceholder') || 'Search models by name or ID...'}
            className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-[var(--theme-border-secondary)]/60 bg-[var(--theme-bg-secondary)]/20 text-[var(--theme-text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--theme-border-focus)]"
            autoFocus
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] p-0.5"
            >
              <X size={12} />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
