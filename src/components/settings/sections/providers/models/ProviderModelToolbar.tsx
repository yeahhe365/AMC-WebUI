import React, { useRef } from 'react';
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
import {
  SETTINGS_NAV_ACTIVE_CLASS,
  SETTINGS_NAV_IDLE_CLASS,
  SETTINGS_SEARCH_INPUT_CLASS,
} from '@/constants/designTokens';
import { useHorizontalScroll } from '@/hooks/ui/useHorizontalScroll';

export type ModelCapabilityTab =
  'all' | 'text' | 'vision' | 'thinking' | 'image' | 'embedding' | 'audio' | 'music' | 'free';

const TOOLBAR_TARGET_CLASS = `inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors disabled:opacity-50 [@media(pointer:fine)]:size-8 ${FOCUS_VISIBLE_RING_INSET_CLASS}`;
const TOOLBAR_IDLE_CLASS =
  'text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)]';
const TOOLBAR_ACTION_CLASS = `inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 @min-[28rem]/model-catalog:px-2.5 [@media(pointer:fine)]:min-h-8 [@media(pointer:fine)]:min-w-8 ${FOCUS_VISIBLE_RING_INSET_CLASS} ${TOOLBAR_IDLE_CLASS}`;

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
  const { scrollRef, checkScroll, fadeClass } = useHorizontalScroll(modelsCount > 0);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-y-1">
        <div className="flex items-center whitespace-nowrap @min-[28rem]/model-catalog:gap-1">
          <button
            type="button"
            onClick={onToggleCollapseAll}
            className={`inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-secondary)] [@media(pointer:fine)]:min-h-8 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
            aria-label={`${t('thirdPartyModelsLabel')} · ${t('thirdPartyToggleCollapseAll')}`}
            title={t('thirdPartyToggleCollapseAll') || 'Toggle collapse all'}
          >
            {t('thirdPartyModelsLabel')}
            <ChevronsUpDown size={14} className="text-[var(--theme-text-secondary)]" />
          </button>
          <button
            ref={searchButtonRef}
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
            <Search size={16} />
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
            <ListChecks size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-center whitespace-nowrap @min-[28rem]/model-catalog:gap-1">
          {isCheckingBatch ? (
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--theme-text-secondary)]">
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
                className={`${TOOLBAR_TARGET_CLASS} text-[var(--theme-text-danger)] hover:bg-[var(--theme-bg-danger)]/10`}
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
              className={TOOLBAR_ACTION_CLASS}
              title={t('thirdPartyProbeAllTooltip') || 'Test all models'}
            >
              <Activity size={16} />
              <span className="@max-[28rem]/model-catalog:sr-only">{t('thirdPartyProbe')}</span>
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
              className={TOOLBAR_ACTION_CLASS}
            >
              <RefreshCw size={16} className={isSyncingModels ? 'animate-spin text-[var(--theme-text-link)]' : ''} />
              <span className="@max-[28rem]/model-catalog:sr-only">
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
              className={`${TOOLBAR_TARGET_CLASS} ${TOOLBAR_IDLE_CLASS}`}
              aria-label={t('thirdPartyResetDefaultModelsTooltip')}
              title={t('thirdPartyResetDefaultModelsTooltip') || '恢复官方预设模型列表'}
            >
              <RotateCcw size={16} />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAddModel}
            className={`${TOOLBAR_TARGET_CLASS} ${TOOLBAR_IDLE_CLASS}`}
            aria-label={t('thirdPartyManualAddModel')}
            title={t('thirdPartyManualAddModel') || 'Add model manually'}
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      {modelsCount > 0 && (
        <div
          ref={scrollRef}
          role="group"
          aria-label={t('thirdPartyModelsLabel')}
          onScroll={checkScroll}
          className={`flex items-center gap-1 overflow-x-auto scroll-px-6 no-scrollbar text-xs select-none [@media(pointer:fine)]:flex-wrap ${fadeClass}`}
        >
          {CAPABILITY_TABS.filter(
            (tab) => tab.id === 'all' || tab.id === activeCapabilityTab || capabilityCounts[tab.id] > 0,
          ).map((tab) => {
            const isActive = activeCapabilityTab === tab.id;
            const count = capabilityCounts[tab.id] ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={(event) => {
                  onSelectCapabilityTab(tab.id);
                  event.currentTarget.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
                }}
                aria-pressed={isActive}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-colors min-h-11 [@media(pointer:fine)]:min-h-8 ${FOCUS_VISIBLE_RING_INSET_CLASS} ${
                  isActive ? SETTINGS_NAV_ACTIVE_CLASS : SETTINGS_NAV_IDLE_CLASS
                }`}
              >
                <span>{t(tab.labelKey) || tab.id}</span>
                <span className="text-micro font-normal tabular-nums text-[var(--theme-text-secondary)]">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {isSearchOpen && (
        <div className="relative animate-in fade-in duration-100">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-secondary)] pointer-events-none"
          />
          <input
            ref={searchInputRef}
            type="text"
            aria-label={t('thirdPartySearchModels')}
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              event.stopPropagation();
              onToggleSearchOpen();
              searchButtonRef.current?.focus();
            }}
            placeholder={t('thirdPartyFilterModelPlaceholder') || 'Search models by name or ID...'}
            className={`${SETTINGS_SEARCH_INPUT_CLASS} pr-11 [@media(pointer:coarse)]:min-h-11`}
            autoFocus
          />
          {searchQuery && (
            <button
              type="button"
              aria-label={t('settingsSearchClearAria')}
              onClick={() => {
                onSearchChange('');
                searchInputRef.current?.focus();
              }}
              className={`absolute right-0 top-1/2 -translate-y-1/2 ${TOOLBAR_TARGET_CLASS} ${TOOLBAR_IDLE_CLASS}`}
            >
              <X size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
