import React from 'react';
import { Virtuoso } from 'react-virtuoso';
import { Check, CircleAlert, CircleCheck, CircleMinus, CircleX, Pin } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useHasCoarsePointer } from '@/hooks/ui/useDevice';
import { GEMINI_PROVIDER_ID, type ModelOption } from '@/types';
import { GEMINI_PROVIDER_UI_ID, useProviderUiStore, type ProviderUiState } from '@/stores/providerUiStore';
import { formatLatency } from '@/utils/format/durationFormat';
import {
  getModelProviderSectionLabelKey,
  getSettingsModelOptionId,
  type ModelCatalogEntry,
  type ModelCatalogSection,
} from '@/utils/model/modelCatalog';
import surface from './ModelPickerSurface.module.css';

type ModelCatalogListVariant = 'picker' | 'compact-picker' | 'settings';

/** Rows rendered before DOM measurement kicks in; keeps short catalogs fully visible on first paint and in tests. */
const INITIAL_ITEM_COUNT = 60;

const TEST_STATES = {
  success: { icon: CircleCheck, label: 'modelPickerTestPassed', color: 'text-[var(--theme-text-success)]' },
  error: { icon: CircleX, label: 'modelPickerTestFailed', color: 'text-[var(--theme-text-danger)]' },
  partial: { icon: CircleAlert, label: 'modelPickerTestPartial', color: 'text-[var(--theme-text-warning)]' },
  skipped: { icon: CircleMinus, label: 'modelPickerTestSkipped', color: 'text-[var(--theme-text-secondary)]' },
};

function getModelTestResult(state: ProviderUiState, model: ModelOption) {
  if (model.unavailable || model.missingApiKey) return null;
  const isGemini =
    !model.providerId || model.providerId === GEMINI_PROVIDER_ID || model.providerId === GEMINI_PROVIDER_UI_ID;
  if (model.apiMode && isGemini !== (model.apiMode === 'gemini-native')) return null;
  const connectionId = isGemini ? GEMINI_PROVIDER_UI_ID : model.providerId;
  if (!connectionId) return null;

  const probe = state.modelProbeResultsByConnection[connectionId]?.[model.id];
  if (probe?.status === 'skipped') return probe;
  const matchingProbe = probe?.connectionId === connectionId && probe.modelId === model.id ? probe : null;

  // Older profiles kept connection tests separately from single and batch model tests.
  if (isGemini) {
    return matchingProbe ?? (state.geminiTestResult?.modelId === model.id ? state.geminiTestResult : null);
  }
  const health = state.healthResultByConnection[connectionId];
  if (
    health?.connectionId === connectionId &&
    health.modelId === model.id &&
    !health.skipped &&
    (!matchingProbe || health.timestamp > matchingProbe.timestamp)
  ) {
    return health;
  }
  return matchingProbe;
}

const ModelTestResult: React.FC<{ model: ModelOption }> = ({ model }) => {
  const { t } = useI18n();
  const result = useProviderUiStore((state) => getModelTestResult(state, model));
  if (!result) return null;
  const status = TEST_STATES[result.status];
  if (!status) return null;
  const latency = result.status === 'skipped' ? null : result.latencyMs;
  return (
    <div className="flex items-start gap-1 text-xs leading-4 text-[var(--theme-text-secondary)]">
      <status.icon size={12} aria-hidden="true" className={`mt-0.5 shrink-0 ${status.color}`} />
      <span className="min-w-0 wrap-anywhere">
        {t(status.label)}
        {latency != null && latency > 0 && (
          <span className="whitespace-nowrap tabular-nums"> · {formatLatency(latency)}</span>
        )}
      </span>
    </div>
  );
};

interface ModelCatalogRow {
  kind: 'entry';
  section: ModelCatalogSection;
  sectionIndex: number;
  entry?: ModelCatalogEntry;
  headerLabel?: string;
  /** Header plus the section's first entry share one virtual row so the group container encloses both. */
  withHeader?: boolean;
}

interface ModelCatalogListProps {
  sections: ModelCatalogSection[];
  variant: ModelCatalogListVariant;
  optionIdPrefix?: string;
  /** Injected so both call sites keep their own icon dependency (shared/ModelIcon). */
  renderModelIcon: (model: ModelOption) => React.ReactNode;
  /** Selection predicate: plain id match in the picker, id+apiMode match in settings. */
  isEntrySelected: (entry: ModelCatalogEntry) => boolean;
  /**
   * Settings-variant badge text for the selected model. Callers in a scoped
   * surface should pass the scope name (e.g. "New chat default") — the default
   * ("Active") would be misleading when the selection is not the in-use model.
   */
  activeBadgeLabel?: string;
  /** Keyboard highlight while focus stays on the search field. */
  activeEntry?: ModelCatalogEntry;
  activeOptionRef?: React.Ref<HTMLButtonElement>;
  /** Click behavior for an available entry; unavailable entries stay inert. */
  onSelectEntry: (entry: ModelCatalogEntry) => void;
  /** Optional hover callback for showing detailed model specifications card. */
  onHoverEntry?: (entry: ModelCatalogEntry) => void;
  /** When set, the virtual scroller reuses this scroll parent instead of owning its scroll. */
  scrollParent?: HTMLElement | null;
  onContentHeightChange?: (height: number) => void;
  onBottomChange?: (atBottom: boolean) => void;
  /** Fired once the virtual scroller mounts so callers can scroll a row into view. */
  onScrollerReady?: (scroller: HTMLElement | null) => void;
  /**
   * Imperative handle forwarded to Virtuoso so keyboard navigation can
   * scroll the active entry into view without measuring the DOM.
   */
  virtualRef?: React.Ref<import('react-virtuoso').VirtuosoHandle>;
}

/**
 * Shared model-catalog rendering extracted from ModelPicker and the settings
 * ModelListView: catalog sections → provider header (+ unavailable / missing
 * key suffixes) → entry buttons (icon / name / missing-key badge / id /
 * selected state). The chat picker uses single-line rows for unambiguous names.
 */
export const ModelCatalogList: React.FC<ModelCatalogListProps> = ({
  sections,
  variant,
  optionIdPrefix = 'model-picker-option',
  renderModelIcon,
  isEntrySelected,
  activeBadgeLabel,
  activeEntry,
  activeOptionRef,
  onSelectEntry,
  onHoverEntry,
  scrollParent,
  onScrollerReady,
  onContentHeightChange,
  onBottomChange,
  virtualRef,
}) => {
  const { t } = useI18n();
  const isPicker = variant !== 'settings';
  const isCompact = variant === 'compact-picker';
  const coarsePointer = useHasCoarsePointer();

  // Muted text color differs per surface: tertiary in the picker dropdown,
  // secondary in the settings list — same tokens as the original components.
  const mutedTextClass = isPicker ? 'text-[var(--theme-text-tertiary)]' : 'text-[var(--theme-text-secondary)]';
  // Option keys must stay scoped per surface: the picker falls back to
  // `gemini`, the settings list to `gemini-native`, matching the DOM ids /
  // testids rendered before this extraction.
  const optionKeyFallbackProviderId = isPicker ? 'gemini' : 'gemini-native';

  const rows = React.useMemo<ModelCatalogRow[]>(() => {
    const result: ModelCatalogRow[] = [];
    sections.forEach((section, sectionIndex) => {
      const label = section.labelKey
        ? t(section.labelKey)
        : section.providerKey && (section.label ?? t(getModelProviderSectionLabelKey(section.providerKey)));
      section.entries.forEach((entry, entryIndex) => {
        result.push({
          kind: 'entry',
          section,
          sectionIndex,
          entry,
          headerLabel: label || undefined,
          withHeader: entryIndex === 0,
        });
      });
    });
    return result;
  }, [sections, t]);

  const itemContent = React.useCallback(
    (index: number, row: ModelCatalogRow | undefined) => {
      if (!row) return null;
      const { section, sectionIndex, headerLabel: label, withHeader } = row;
      const entry = row.entry!;
      const isSelected = isEntrySelected(entry);
      const isActive = activeEntry === entry;
      const optionKey = `${entry.model.providerId ?? optionKeyFallbackProviderId}:${entry.id}`;
      const isUnavailable = Boolean(entry.model.unavailable);
      const optionProps = {
        ref: isActive ? activeOptionRef : undefined,
        'aria-description': label,
        'aria-posinset': index + 1,
        'aria-setsize': rows.length,
        tabIndex: -1,
      };

      const header = withHeader ? (
        <div>
          {label && (
            <div
              className={`wrap-anywhere pb-1 font-semibold text-xs ${isCompact ? `px-3 text-[var(--theme-text-secondary)] ${sectionIndex ? 'pt-3' : 'pt-1.5'}` : `pt-1 px-2 uppercase tracking-[0.08em] ${mutedTextClass}`}`}
            >
              {label}
              {section.unavailable ? ` · ${t('thirdPartyConnectionUnavailable')}` : ''}
              {section.missingApiKey ? ` · ${t('thirdPartyApiKeyMissing')}` : ''}
            </div>
          )}
          {section.unavailable && (
            <p className={`px-2 pb-1 text-xs ${mutedTextClass}`}>{t('thirdPartyConnectionUnavailableHint')}</p>
          )}
        </div>
      ) : null;

      const wrapWithHeader = (button: React.ReactNode) =>
        withHeader ? (
          <div
            data-provider-section={section.providerKey}
            role={(isCompact || !isPicker) && label ? 'group' : undefined}
            aria-label={isCompact || !isPicker ? label : undefined}
            className={isCompact ? 'space-y-0.5' : 'space-y-1'}
          >
            {header}
            {button}
          </div>
        ) : (
          button
        );

      if (isPicker) {
        return wrapWithHeader(
          <button
            {...optionProps}
            id={`${optionIdPrefix}-${optionKey}`}
            role="option"
            type="button"
            aria-selected={isSelected}
            aria-disabled={isUnavailable}
            data-previewed={isActive || undefined}
            disabled={isUnavailable}
            title={isCompact ? `${entry.name} · ${entry.id}` : undefined}
            onClick={() => onSelectEntry(entry)}
            onPointerMove={(event) => {
              // Scrolling virtual rows under a stationary pointer must not change the keyboard target.
              if (!isActive && !isUnavailable && event.pointerType !== 'touch') onHoverEntry?.(entry);
            }}
            onFocus={() => onHoverEntry?.(entry)}
            className={`${surface.option} flex w-full justify-between rounded-[10px] px-3 text-left text-sm outline-none transition-colors focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[var(--theme-border-focus)] ${
              isCompact
                ? 'min-h-9.5 items-center py-1.5 pointer-coarse:min-h-11.5 pointer-coarse:text-title-sm'
                : 'items-start py-2.5'
            }`}
          >
            <div
              className={`flex gap-2.5 min-w-0 flex-grow overflow-hidden ${isCompact ? 'items-center' : 'items-start'}`}
            >
              <div className={`flex-shrink-0 ${isCompact ? '' : 'mt-0.5'}`}>{renderModelIcon(entry.model)}</div>
              <div className="min-w-0 flex-grow">
                <div className={`flex items-center gap-x-2 ${isCompact ? 'min-w-0' : 'flex-wrap'}`}>
                  <span
                    className={
                      isCompact
                        ? `wrap-anywhere leading-5 text-[var(--theme-text-primary)] ${isSelected ? 'font-semibold' : 'font-medium'}`
                        : `wrap-anywhere text-[var(--theme-text-primary)] ${isSelected ? 'font-semibold' : ''}`
                    }
                    title={isCompact ? undefined : entry.name}
                  >
                    {entry.name}
                  </span>
                  {!isCompact && entry.model.isPinned && (
                    <Pin
                      size={11}
                      className="shrink-0 text-[var(--theme-border-focus)] fill-current"
                      data-testid="model-pinned-icon"
                    />
                  )}
                  {!isCompact && entry.model.missingApiKey && (
                    <span className="text-nano uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--theme-bg-warning)] text-[var(--theme-text-warning)]">
                      {t('thirdPartyApiKeyMissing')}
                    </span>
                  )}
                </div>
                {(!isCompact || section.duplicateNames?.has(entry.name)) && (
                  <div className="mt-0.5 wrap-anywhere font-mono text-xs text-[var(--theme-text-secondary)]">
                    {entry.id}
                  </div>
                )}
                <ModelTestResult model={entry.model} />
              </div>
            </div>

            <div className={`flex items-center shrink-0 ${isCompact ? 'gap-2 pl-1' : 'pl-3 pt-0.5'}`}>
              {isCompact && entry.model.isPinned && (
                <Pin
                  size={13}
                  aria-hidden="true"
                  className={`text-[var(--theme-text-tertiary)] ${isSelected ? '' : 'mr-6'}`}
                  data-testid="model-pinned-icon"
                />
              )}
              {isSelected && (
                <Check
                  size={isCompact ? 16 : 14}
                  className="text-[var(--theme-text-link)]"
                  strokeWidth={isCompact ? 2.5 : 1.5}
                />
              )}
            </div>
          </button>,
        );
      }

      return wrapWithHeader(
        <button
          {...optionProps}
          type="button"
          id={getSettingsModelOptionId(optionIdPrefix, entry)}
          data-testid={`settings-model-option-${optionKey}`}
          role="option"
          aria-selected={isSelected}
          aria-disabled={isUnavailable}
          disabled={isUnavailable}
          onPointerDown={(event) => {
            event.preventDefault();
          }}
          onClick={() => {
            if (isUnavailable) {
              return;
            }
            onSelectEntry(entry);
          }}
          className={`w-full flex items-start gap-2.5 px-2.5 py-2 text-sm rounded-lg border transition-colors text-left ${
            isUnavailable
              ? 'opacity-50 cursor-not-allowed border-transparent text-[var(--theme-text-secondary)]'
              : isSelected
                ? 'bg-[var(--theme-bg-accent)]/10 border-[var(--theme-border-focus)] text-[var(--theme-text-primary)]'
                : 'border-transparent text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)]/50 hover:border-[var(--theme-border-secondary)] hover:text-[var(--theme-text-primary)]'
          } ${isActive ? 'ring-2 ring-inset ring-[var(--theme-border-focus)]' : ''}`}
        >
          <div className={`flex-shrink-0 mt-0.5 ${isSelected ? 'text-[var(--theme-text-link)]' : 'opacity-70'}`}>
            {renderModelIcon(entry.model)}
          </div>
          <div className="flex-grow min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`font-medium truncate ${isSelected ? 'text-[var(--theme-text-link)]' : ''}`}>
                {entry.name}
              </span>
              {entry.model.isPinned && (
                <Pin
                  size={11}
                  className="text-[var(--theme-border-focus)] fill-current shrink-0"
                  data-testid="model-pinned-icon"
                />
              )}
              {entry.model.missingApiKey && (
                <span className="text-nano uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--theme-bg-warning)] text-[var(--theme-text-warning)]">
                  {t('thirdPartyApiKeyMissing')}
                </span>
              )}
            </div>
            <div className="wrap-anywhere font-mono text-xs text-[var(--theme-text-secondary)]">{entry.id}</div>
          </div>

          {isSelected && (
            <div className="flex max-w-[40%] shrink-0 items-center gap-1 rounded-lg bg-[var(--theme-bg-accent)] px-1.5 py-0.5 text-nano font-semibold text-[var(--theme-text-accent)]">
              <Check size={11} strokeWidth={2.5} className="shrink-0" />
              <span>{activeBadgeLabel ?? t('settingsActiveModel')}</span>
            </div>
          )}
        </button>,
      );
    },
    [
      activeEntry,
      activeOptionRef,
      activeBadgeLabel,
      isCompact,
      isEntrySelected,
      isPicker,
      mutedTextClass,
      onHoverEntry,
      onSelectEntry,
      optionIdPrefix,
      optionKeyFallbackProviderId,
      renderModelIcon,
      rows.length,
      t,
    ],
  );

  const rowComponents = React.useMemo(
    () => ({
      Item: React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
        ({ children, style, ...props }, ref) => (
          <div {...props} ref={ref} style={style} className={isCompact ? 'pb-0.5' : 'pb-1'}>
            {children}
          </div>
        ),
      ),
    }),
    [isCompact],
  );
  rowComponents.Item.displayName = 'ModelCatalogItem';

  const computeItemKey = React.useCallback(
    (index: number, row: ModelCatalogRow | undefined) => {
      if (!row) return index;
      return `${row.entry!.model.providerId ?? optionKeyFallbackProviderId}:${row.entry!.id}`;
    },
    [optionKeyFallbackProviderId],
  );

  const handleScrollerRef = React.useCallback(
    (scroller: Window | HTMLElement | null) => {
      onScrollerReady?.(scroller instanceof HTMLElement ? scroller : null);
    },
    [onScrollerReady],
  );

  if (scrollParent) {
    return (
      <Virtuoso
        ref={virtualRef}
        customScrollParent={scrollParent}
        data={rows}
        itemContent={itemContent}
        computeItemKey={computeItemKey}
        components={rowComponents}
        initialItemCount={Math.min(INITIAL_ITEM_COUNT, rows.length)}
        increaseViewportBy={2000}
      />
    );
  }

  // Keep short catalogs accessible in full, including off-screen category headings.
  const largePicker = isCompact && rows.length > 32;
  // Estimate a normal row including its gap, since the first row also contains the heading.
  const rowHeight = coarsePointer ? 48 : 40;
  return (
    <Virtuoso
      ref={virtualRef}
      tabIndex={-1}
      defaultItemHeight={largePicker ? rowHeight : undefined}
      className="custom-scrollbar min-h-0 flex-1"
      totalListHeightChanged={onContentHeightChange}
      atBottomStateChange={onBottomChange}
      scrollerRef={handleScrollerRef}
      data={rows}
      itemContent={itemContent}
      computeItemKey={computeItemKey}
      components={rowComponents}
      initialItemCount={Math.min(largePicker ? 14 : INITIAL_ITEM_COUNT, rows.length)}
      increaseViewportBy={largePicker ? 180 : 2000}
    />
  );
};
