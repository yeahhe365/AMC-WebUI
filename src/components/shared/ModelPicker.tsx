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
import { Search } from 'lucide-react';
import { useClickOutside } from '@/hooks/ui/useClickOutside';
import { useListboxNavigation } from '@/hooks/ui/useListboxNavigation';
import {
  buildChatModelPickerSections,
  buildModelCatalog,
  buildModelCatalogSections,
  filterModelCatalog,
  type ModelCatalogEntry,
} from '@/utils/model/modelCatalog';
import { SETTINGS_SEARCH_INPUT_CLASS } from '@/constants/designTokens';
import { getModelIcon } from './ModelIcon';
import { ModelCatalogList } from './ModelCatalogList';
import { ModelDetailCard } from './ModelDetailCard';

interface ModelPickerProps {
  models: ModelOption[];
  selectedId: string;
  selectedProviderId?: ChatProviderId;
  onSelect: (modelId: string, providerId?: ChatProviderId) => void;

  renderTrigger: (props: {
    isOpen: boolean;
    setIsOpen: (v: boolean) => void;
    selectedModel: ModelOption | undefined;
    ref: RefObject<HTMLDivElement>;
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
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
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
  const selectableIndexes = visibleEntries
    .map((entry, index) => (entry.model.unavailable ? -1 : index))
    .filter((index) => index >= 0);
  const firstSelectableIndex = selectableIndexes[0] ?? -1;
  const selectedIndex = visibleEntries.findIndex((entry) => entry.model === selectedModel);
  const getInitialActiveIndex = () => (selectedIndex >= 0 ? selectedIndex : firstSelectableIndex);

  const navigation = useListboxNavigation({
    getInitialActiveIndex,
    getRelativeActiveIndex: (currentIndex, directionStep) => {
      if (selectableIndexes.length === 0) {
        return -1;
      }

      const positionInSelectable = selectableIndexes.indexOf(currentIndex);
      const nextPosition =
        positionInSelectable === -1
          ? directionStep === 1
            ? 0
            : selectableIndexes.length - 1
          : (positionInSelectable + directionStep + selectableIndexes.length) % selectableIndexes.length;
      return selectableIndexes[nextPosition];
    },
    getFirstActiveIndex: () => firstSelectableIndex,
    getLastActiveIndex: () => selectableIndexes.at(-1) ?? -1,
    onSelectActiveIndex: (index) => {
      const entry = visibleEntries[index === -1 ? firstSelectableIndex : index];
      if (entry) {
        handleSelectModel(entry);
      }
    },
  });

  const { isOpen, activeIndex } = navigation;

  useEffect(() => {
    if (!isOpen) {
      setHoveredEntry(null);
      setQuery('');
      return;
    }
    if (!compact) updateBottomFade();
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

  const handleSelectModel = (entry: ModelCatalogEntry) => {
    if (entry.model.unavailable) {
      return;
    }
    focusCompactTrigger();
    onSelect(entry.id, entry.model.providerId);
    navigation.close();
  };

  useClickOutside(containerRef, () => navigation.close(), isOpen);

  const activeEntry = activeIndex >= 0 ? visibleEntries[activeIndex] : undefined;
  const detailModel = hoveredEntry?.model || activeEntry?.model || selectedModel;
  const isDetailSelected = detailModel === selectedModel;
  // Same model id may exist on several providers — scope option ids by provider
  // so DOM ids, aria-activedescendant, and React keys stay unique.
  const activeOptionKey = activeEntry ? `${activeEntry.model.providerId ?? 'gemini'}:${activeEntry.id}` : undefined;
  const activeDescendantId = activeOptionKey ? `${listboxId}-${activeOptionKey}` : undefined;

  useLayoutEffect(() => {
    if (!compact || !isOpen || !activeDescendantId) return;
    const list = listRef.current;
    const option = list?.ownerDocument.getElementById(activeDescendantId);
    if (!list || !option) return;
    const optionBounds = option.getBoundingClientRect();
    const listBounds = list.getBoundingClientRect();
    if (optionBounds.top < listBounds.top) list.scrollTop += optionBounds.top - listBounds.top;
    else if (optionBounds.bottom > listBounds.bottom) list.scrollTop += optionBounds.bottom - listBounds.bottom;
  }, [activeDescendantId, compact, isOpen]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    const isSearchTarget = event.target === searchRef.current;
    if (isSearchTarget && !['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(event.key)) return;

    if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
      setHoveredEntry(null);
    }
    navigation.handleKeyDown(event);
    if (isSearchTarget && event.key === 'Escape') focusCompactTrigger();
  };

  return (
    <div
      className="relative min-w-0 max-w-full"
      ref={containerRef}
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        if (compact && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) navigation.close();
      }}
    >
      {renderTrigger({
        isOpen,
        setIsOpen: (nextIsOpen) => (nextIsOpen ? navigation.open() : navigation.close()),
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
          className={`absolute top-full left-0 mt-1 bg-[var(--theme-bg-secondary)] border border-[var(--theme-border-primary)] rounded-xl shadow-premium z-50 flex flex-col modal-enter-animation overflow-hidden ${dropdownClassName || 'w-full min-w-[280px] max-h-[300px]'}`}
        >
          {!models.length ? (
            <div className="p-4 text-center">
              <p className="text-xs text-[var(--theme-text-tertiary)] mt-2">{t('appNoModelsAvailable')}</p>
            </div>
          ) : (
            <>
              {compact && effectiveModels.length > 1 && (
                <div className="relative shrink-0 border-b border-[var(--theme-border-primary)] p-2">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[var(--theme-text-tertiary)]"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchRef}
                    type="text"
                    role="combobox"
                    className={`${SETTINGS_SEARCH_INPUT_CLASS} max-sm:text-base`}
                    placeholder={t('modelPickerSearch')}
                    aria-label={t('modelPickerSearch')}
                    aria-expanded="true"
                    aria-autocomplete="list"
                    aria-controls={listboxId}
                    aria-activedescendant={activeDescendantId}
                    autoComplete="off"
                    spellCheck={false}
                    value={query}
                    onChange={(event) => {
                      setQuery(event.currentTarget.value);
                      setHoveredEntry(null);
                      navigation.setActiveIndex(-1);
                      if (listRef.current) listRef.current.scrollTop = 0;
                    }}
                  />
                </div>
              )}
              <div
                id={listboxId}
                ref={listRef}
                onScroll={compact ? undefined : updateBottomFade}
                className={`min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-1.5 flex-grow space-y-2 ${showBottomFade && !compact ? 'fade-mask-y-b' : ''}`}
                role="listbox"
                aria-activedescendant={activeDescendantId}
              >
                {sections.length === 0 ? (
                  <div className="px-3 py-5 text-center text-xs text-[var(--theme-text-tertiary)]">
                    {t('modelPickerNoResults')}
                  </div>
                ) : (
                  <ModelCatalogList
                    sections={sections}
                    variant={compact ? 'compact-picker' : 'picker'}
                    optionIdPrefix={listboxId}
                    renderModelIcon={getModelIcon}
                    isEntrySelected={(entry) => entry.model === selectedModel}
                    activeEntry={activeEntry}
                    onSelectEntry={handleSelectModel}
                    onHoverEntry={(entry) => {
                      // Keep the preview while the pointer crosses to its card for reading or scrolling.
                      if (entry) setHoveredEntry(entry);
                    }}
                  />
                )}
              </div>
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
