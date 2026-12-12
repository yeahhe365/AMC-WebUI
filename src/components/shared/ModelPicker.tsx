import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
import React, {
  useId,
  useMemo,
  useRef,
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
  type RefObject,
} from 'react';
import { GEMINI_PROVIDER_ID, type ModelOption, type ChatProviderId } from '@/types';
import { useClickOutside } from '@/hooks/ui/useClickOutside';
import { useModelPickerNavigation } from '@/hooks/ui/useModelPickerNavigation';
import {
  buildChatModelPickerSections,
  buildModelCatalog,
  buildModelCatalogSections,
  filterModelCatalog,
  type ModelCatalogEntry,
} from '@/utils/model/modelCatalog';
import { getModelIcon } from './ModelIcon';
import { ModelCatalogList } from './ModelCatalogList';
import { ModelDetailCard } from './ModelDetailCard';
import { ModelPickerSearchInput } from './ModelPickerSearchInput';
import surface from './ModelPickerSurface.module.css';
import type { VirtuosoHandle } from 'react-virtuoso';

interface ModelPickerProps {
  models: ModelOption[];
  selectedId: string;
  selectedProviderId?: ChatProviderId;
  onSelect: (modelId: string, providerId?: ChatProviderId) => void;

  renderTrigger: (props: {
    isOpen: boolean;
    setIsOpen: (open: boolean, focusSearch?: boolean) => void;
    selectedModel: ModelOption | undefined;
    ref: RefObject<HTMLDivElement | null>;
    listboxId: string;
    activeDescendantId: string | undefined;
  }) => React.ReactNode;

  dropdownClassName?: string;
  dropdownMaxHeight?: number;
  compact?: boolean;
}

export const ModelPicker: React.FC<ModelPickerProps> = ({
  models,
  selectedId,
  selectedProviderId,
  onSelect,
  renderTrigger,
  dropdownClassName,
  dropdownMaxHeight = 300,
  compact = false,
}) => {
  const { t } = useI18n();
  const { window: targetWindow } = useWindowContext();
  const listboxId = useId();

  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const focusSearchOnOpen = useRef(false);
  const [query, setQuery] = useState('');
  const [dropdownPosition, setDropdownPosition] = useState({
    offset: 0,
    width: 320,
    above: false,
    height: dropdownMaxHeight,
    detailHeight: dropdownMaxHeight,
  });
  // Bottom-edge fade while the list still has content below the fold — gone
  // once the user scrolls to the end, so the last row is never obscured.
  const [showBottomFade, setShowBottomFade] = useState(false);
  const [hoveredEntry, setHoveredEntry] = useState<ModelCatalogEntry | null>(null);
  const [detailSide, setDetailSide] = useState<'right' | 'left' | null>(null);

  const updateBottomFade = useCallback(() => {
    const listElement = listRef.current;
    if (!listElement) return;
    setShowBottomFade(listElement.scrollTop + listElement.clientHeight < listElement.scrollHeight - 4);
  }, []);

  const handleScrollerReady = useCallback(
    (scroller: HTMLElement | null) => {
      listRef.current = scroller as HTMLDivElement | null;
      if (!compact && scroller) {
        setShowBottomFade(scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 4);
      }
    },
    [compact],
  );

  const selectedModel = models.find(
    (model) =>
      model.id === selectedId &&
      (!selectedProviderId ||
        (model.providerId ?? (model.apiMode !== 'third-party' ? GEMINI_PROVIDER_ID : undefined)) ===
          selectedProviderId),
  );
  const effectiveModels = useMemo(
    () => models.filter((model) => model.visibleInSelector !== false || model === selectedModel),
    [models, selectedModel],
  );
  const catalog = useMemo(() => buildModelCatalog(effectiveModels), [effectiveModels]);
  const sections = useMemo(() => {
    const entries = filterModelCatalog(catalog, query);
    return compact ? buildChatModelPickerSections(entries) : buildModelCatalogSections(entries);
  }, [catalog, compact, query]);
  const visibleEntries = useMemo(() => sections.flatMap((section) => section.entries), [sections]);
  const navigation = useModelPickerNavigation(
    visibleEntries,
    (entry) => entry.model === selectedModel,
    handleSelectModel,
  );

  const { isOpen, activeIndex } = navigation;

  useLayoutEffect(() => {
    if (!isOpen || !focusSearchOnOpen.current) return;
    focusSearchOnOpen.current = false;
    searchRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen || !compact || effectiveModels.length <= 1) return;
    if (focusSearchOnOpen.current) return;
    searchRef.current?.focus({ preventScroll: true });
  }, [isOpen, compact, effectiveModels.length, sections]);

  useEffect(() => {
    if (isOpen && !compact) updateBottomFade();
  }, [compact, isOpen, sections, updateBottomFade]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const visualViewport = targetWindow.visualViewport;

    const positionDropdown = () => {
      const anchor = containerRef.current;
      const dropdown = dropdownRef.current;
      if (!anchor || !dropdown) return;

      const padding = 8;
      const anchorRect = anchor.getBoundingClientRect();
      const anchorLeft = anchorRect.left;
      const width = dropdown.offsetWidth;
      const left = Math.max(padding, Math.min(anchorLeft, targetWindow.innerWidth - padding - width));
      const offset = left - anchorLeft;
      const viewportTop = visualViewport?.offsetTop ?? 0;
      let visibleTop = viewportTop + padding;
      let visibleBottom = viewportTop + (visualViewport?.height ?? targetWindow.innerHeight) - padding;
      for (let parent = anchor.parentElement; parent; parent = parent.parentElement) {
        if (/(auto|scroll|hidden|clip)/.test(targetWindow.getComputedStyle(parent).overflowY)) {
          const bounds = parent.getBoundingClientRect();
          visibleTop = Math.max(visibleTop, bounds.top);
          visibleBottom = Math.min(visibleBottom, bounds.bottom);
        }
      }
      const below = Math.max(0, visibleBottom - anchorRect.bottom - 4);
      const aboveSpace = Math.max(0, anchorRect.top - visibleTop - 4);
      const above = below < Math.min(dropdownMaxHeight, 240) && aboveSpace > below;
      const height = Math.min(dropdownMaxHeight, above ? aboveSpace : below);
      setDropdownPosition((current) =>
        current.offset === offset &&
        current.width === width &&
        current.above === above &&
        current.height === height &&
        current.detailHeight === below
          ? current
          : { offset, width, above, height, detailHeight: below },
      );
      const detailWidth = 320;
      setDetailSide(
        targetWindow.innerWidth - (left + width) >= detailWidth + 16
          ? 'right'
          : left >= detailWidth + 16
            ? 'left'
            : null,
      );
    };

    positionDropdown();
    targetWindow.addEventListener('resize', positionDropdown);
    targetWindow.addEventListener('scroll', positionDropdown, true);
    visualViewport?.addEventListener('resize', positionDropdown);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(positionDropdown);
    if (containerRef.current) observer?.observe(containerRef.current);
    if (dropdownRef.current) observer?.observe(dropdownRef.current);
    return () => {
      targetWindow.removeEventListener('resize', positionDropdown);
      targetWindow.removeEventListener('scroll', positionDropdown, true);
      visualViewport?.removeEventListener('resize', positionDropdown);
      observer?.disconnect();
    };
  }, [isOpen, dropdownMaxHeight, targetWindow]);

  const focusCompactTrigger = () => {
    if (compact) {
      containerRef.current
        ?.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')
        ?.focus({ preventScroll: true });
    }
  };

  const closePicker = () => {
    focusSearchOnOpen.current = false;
    setQuery('');
    setHoveredEntry(null);
    navigation.close();
  };

  function handleSelectModel(entry: ModelCatalogEntry) {
    if (entry.model.unavailable) {
      return;
    }
    focusCompactTrigger();
    onSelect(entry.id, entry.model.providerId);
    closePicker();
  }

  useClickOutside(containerRef, closePicker, isOpen);

  const activeEntry = activeIndex >= 0 ? visibleEntries[activeIndex] : undefined;
  const detailModel = hoveredEntry?.model || activeEntry?.model || selectedModel;
  const isDetailSelected = detailModel === selectedModel;
  // Same model id may exist on several providers — scope option ids by provider
  // so DOM ids, aria-activedescendant, and React keys stay unique.
  const activeOptionKey = activeEntry ? `${activeEntry.model.providerId ?? 'gemini'}:${activeEntry.id}` : undefined;
  const activeDescendantId = activeOptionKey ? `${listboxId}-${activeOptionKey}` : undefined;

  useLayoutEffect(() => {
    if (!compact || !isOpen || activeIndex < 0) return;
    // ModelCatalogList renders one virtual row per entry (the section header rides
    // on the first entry's row), so the virtual index matches visibleEntries order.
    virtuosoRef.current?.scrollIntoView({ index: activeIndex, behavior: 'auto' });
  }, [activeIndex, compact, isOpen]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    const isSearchTarget = event.target === searchRef.current;
    if (isSearchTarget && !['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(event.key)) return;

    if (event.key === 'Escape' && navigation.isOpenRef.current) {
      event.preventDefault();
      closePicker();
      if (isSearchTarget) focusCompactTrigger();
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
      setHoveredEntry(null);
    }
    const wasOpen = navigation.isOpenRef.current;
    navigation.handleKeyDown(event);
    if (compact && !wasOpen && navigation.isOpenRef.current) {
      focusSearchOnOpen.current = true;
    }
  };

  return (
    <div
      className="relative min-w-0 max-w-full"
      ref={containerRef}
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        if (compact && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closePicker();
      }}
    >
      {renderTrigger({
        isOpen,
        setIsOpen: (nextIsOpen, focusSearch = false) => {
          focusSearchOnOpen.current = compact && nextIsOpen && focusSearch;
          if (nextIsOpen) navigation.open();
          else closePicker();
        },
        selectedModel,
        ref: containerRef,
        listboxId,
        activeDescendantId,
      })}

      {isOpen && (
        <div
          ref={dropdownRef}
          style={{
            left: dropdownPosition.offset,
            maxWidth: 'calc(100vw - 16px)',
            maxHeight: dropdownPosition.height,
            top: dropdownPosition.above ? 'auto' : '100%',
            bottom: dropdownPosition.above ? '100%' : 'auto',
            marginTop: dropdownPosition.above ? 0 : 4,
            marginBottom: dropdownPosition.above ? 4 : 0,
          }}
          className={`absolute top-full left-0 mt-1 z-50 flex flex-col modal-enter-animation overflow-hidden ${compact ? surface.panel : 'rounded-xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] shadow-premium'} ${dropdownClassName || 'w-full min-w-[280px] max-h-[300px]'}`}
        >
          {!models.length ? (
            <div className="p-4 text-center">
              <p className="text-xs text-[var(--theme-text-tertiary)] mt-2">{t('appNoModelsAvailable')}</p>
            </div>
          ) : (
            <>
              {compact && effectiveModels.length > 1 && (
                <ModelPickerSearchInput
                  compact
                  autoFocus
                  inputRef={searchRef}
                  listboxId={listboxId}
                  activeDescendantId={activeDescendantId}
                  value={query}
                  onChange={(nextQuery) => {
                    setQuery(nextQuery);
                    setHoveredEntry(null);
                    navigation.setActiveIndex(-1);
                    if (listRef.current) listRef.current.scrollTop = 0;
                  }}
                />
              )}
              {sections.length === 0 ? (
                <div
                  id={listboxId}
                  role="listbox"
                  aria-activedescendant={activeDescendantId}
                  className={`min-h-0 overflow-y-auto overscroll-contain custom-scrollbar flex-grow ${compact ? 'px-2 pt-0.5 pb-8' : 'p-1.5 pb-8'}`}
                >
                  <div className="px-3 py-5 text-center text-xs text-[var(--theme-text-tertiary)]">
                    {t('modelPickerNoResults')}
                  </div>
                </div>
              ) : (
                <div
                  id={listboxId}
                  role="listbox"
                  aria-activedescendant={activeDescendantId}
                  onScroll={compact ? undefined : updateBottomFade}
                  className={`relative min-h-0 flex-grow ${compact ? 'px-2 pt-0.5 pb-8' : 'px-1.5 pb-8'} ${showBottomFade && !compact ? 'fade-mask-y-b' : ''}`}
                >
                  <ModelCatalogList
                    sections={sections}
                    variant={compact ? 'compact-picker' : 'picker'}
                    optionIdPrefix={listboxId}
                    renderModelIcon={getModelIcon}
                    isEntrySelected={(entry) => entry.model === selectedModel}
                    activeEntry={activeEntry}
                    previewEntry={compact ? (hoveredEntry ?? activeEntry) : undefined}
                    onSelectEntry={handleSelectModel}
                    onHoverEntry={(entry) => {
                      // Keep the preview while the pointer crosses to its card for reading or scrolling.
                      if (entry) setHoveredEntry(entry);
                    }}
                    onScrollerReady={handleScrollerReady}
                    virtualRef={virtuosoRef}
                  />
                </div>
              )}
              <div
                aria-hidden="true"
                data-testid="model-picker-bottom-fade"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[var(--theme-bg-secondary)] to-transparent"
              />
            </>
          )}
        </div>
      )}

      {isOpen &&
        detailSide &&
        !dropdownPosition.above &&
        dropdownPosition.height >= dropdownMaxHeight &&
        detailModel && (
          <div
            data-testid="model-picker-detail-hovercard"
            style={{
              ...(detailSide === 'right'
                ? { left: dropdownPosition.offset + dropdownPosition.width + 8 }
                : { right: `calc(100% - ${dropdownPosition.offset}px + 8px)` }),
              maxHeight: dropdownPosition.detailHeight,
            }}
            className={`hidden sm:block absolute top-full mt-1 z-50 transition-all duration-150 animate-in fade-in zoom-in-95 pointer-events-none ${compact ? '[@media(hover:none)]:hidden' : ''} ${
              detailSide === 'left' ? 'right-[calc(100%+8px)]' : 'left-[328px]'
            }`}
          >
            <ModelDetailCard
              model={detailModel}
              selectionStatus={isDetailSelected ? 'selected' : 'preview'}
              className="max-h-[inherit] overflow-y-auto custom-scrollbar"
              renderModelIcon={getModelIcon}
            />
          </div>
        )}
    </div>
  );
};
