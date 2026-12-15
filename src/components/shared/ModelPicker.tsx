import { SearchX } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
import React, { useId, useMemo, useRef, useState, useLayoutEffect } from 'react';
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

const DETAIL_WIDTH = 320;

interface ModelPickerProps {
  models: ModelOption[];
  selectedId: string;
  selectedProviderId?: ChatProviderId;
  onSelect: (modelId: string, providerId?: ChatProviderId) => void;

  renderTrigger: (props: {
    isOpen: boolean;
    onTriggerClick: React.MouseEventHandler<HTMLButtonElement>;
    selectedModel: ModelOption | undefined;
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
  const dropdownRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const focusSearchOnOpen = useRef(false);
  const [query, setQuery] = useState('');
  const [dropdownPosition, setDropdownPosition] = useState({
    offset: 0,
    above: false,
    height: dropdownMaxHeight,
    detailSide: null as 'right' | 'left' | null,
  });
  const [atBottom, setAtBottom] = useState(true);
  const [hoveredEntry, setHoveredEntry] = useState<ModelCatalogEntry | null>(null);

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
  const catalog = useMemo(() => buildModelCatalog(effectiveModels, t), [effectiveModels, t]);
  const allSections = useMemo(
    () => (compact ? buildChatModelPickerSections(catalog) : buildModelCatalogSections(catalog)),
    [catalog, compact],
  );
  const sections = useMemo(() => {
    if (!query.trim()) return allSections;
    return allSections.flatMap((section) => {
      const entries = filterModelCatalog(section.entries, query);
      return entries.length ? [{ ...section, entries }] : [];
    });
  }, [allSections, query]);
  const visibleEntries = useMemo(() => sections.flatMap((section) => section.entries), [sections]);
  const navigation = useModelPickerNavigation(
    visibleEntries,
    (entry) => entry.model === selectedModel,
    handleSelectModel,
    query,
  );

  const { isOpen, activeIndex } = navigation;

  useLayoutEffect(() => {
    if (!isOpen) return;
    if (!compact) listboxRef.current?.focus({ preventScroll: true });
    if (!focusSearchOnOpen.current) return;
    focusSearchOnOpen.current = false;
    searchRef.current?.focus({ preventScroll: true });
  }, [isOpen, compact]);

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
      let visibleLeft = padding;
      let visibleRight = targetWindow.innerWidth - padding;
      let visibleTop = viewportTop + padding;
      let visibleBottom = viewportTop + (visualViewport?.height ?? targetWindow.innerHeight) - padding;
      for (let parent = anchor.parentElement; parent; parent = parent.parentElement) {
        const style = targetWindow.getComputedStyle(parent);
        const clipsX = /auto|scroll|hidden|clip/.test(style.overflowX);
        const clipsY = /auto|scroll|hidden|clip/.test(style.overflowY);
        if (!clipsX && !clipsY) continue;
        const bounds = parent.getBoundingClientRect();
        if (clipsX) {
          visibleLeft = Math.max(visibleLeft, bounds.left);
          visibleRight = Math.min(visibleRight, bounds.right);
        }
        if (clipsY) {
          visibleTop = Math.max(visibleTop, bounds.top);
          visibleBottom = Math.min(visibleBottom, bounds.bottom);
        }
      }
      const below = Math.max(0, visibleBottom - anchorRect.bottom - 4);
      const aboveSpace = Math.max(0, anchorRect.top - visibleTop - 4);
      const above = below < Math.min(dropdownMaxHeight, 240) && aboveSpace > below;
      const height = Math.min(dropdownMaxHeight, above ? aboveSpace : below);
      let detailSide: 'right' | 'left' | null = null;
      if (!above && height >= Math.min(360, dropdownMaxHeight) && !targetWindow.matchMedia?.('(hover: none)').matches) {
        if (visibleRight - (left + width) >= DETAIL_WIDTH) detailSide = 'right';
        else if (left - visibleLeft >= DETAIL_WIDTH) detailSide = 'left';
      }
      setDropdownPosition((current) =>
        current.offset === offset &&
        current.above === above &&
        current.height === height &&
        current.detailSide === detailSide
          ? current
          : { offset, above, height, detailSide },
      );
    };

    const handleScroll = (event: Event) => {
      // Only a scrolling ancestor can move the trigger. Ignore the list and detail card.
      if (containerRef.current && event.composedPath().includes(containerRef.current)) return;
      positionDropdown();
    };
    positionDropdown();
    targetWindow.addEventListener('resize', positionDropdown);
    targetWindow.addEventListener('scroll', handleScroll, true);
    visualViewport?.addEventListener('resize', positionDropdown);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(positionDropdown);
    if (containerRef.current) observer?.observe(containerRef.current);
    if (dropdownRef.current) observer?.observe(dropdownRef.current);
    return () => {
      targetWindow.removeEventListener('resize', positionDropdown);
      targetWindow.removeEventListener('scroll', handleScroll, true);
      visualViewport?.removeEventListener('resize', positionDropdown);
      observer?.disconnect();
    };
  }, [isOpen, dropdownMaxHeight, targetWindow]);

  const focusTrigger = () => {
    containerRef.current
      ?.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')
      ?.focus({ preventScroll: true });
  };

  const closePicker = () => {
    focusSearchOnOpen.current = false;
    setQuery('');
    setAtBottom(true);
    setHoveredEntry(null);
    navigation.close();
  };

  const onTriggerClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (isOpen) return closePicker();
    const { nativeEvent, currentTarget } = event;
    const isMouseClick =
      'pointerType' in nativeEvent && nativeEvent.pointerType
        ? nativeEvent.pointerType === 'mouse'
        : currentTarget.ownerDocument.defaultView?.matchMedia?.('(pointer: fine)').matches;
    focusSearchOnOpen.current = compact && (event.detail === 0 || Boolean(isMouseClick));
    navigation.open();
  };

  function handleSelectModel(entry: ModelCatalogEntry) {
    if (entry.model.unavailable) {
      return;
    }
    focusTrigger();
    onSelect(entry.id, entry.model.providerId);
    closePicker();
  }

  useClickOutside(containerRef, closePicker, isOpen);

  const hoveredIndex = hoveredEntry ? visibleEntries.indexOf(hoveredEntry) : -1;
  const activeEntry = visibleEntries[hoveredIndex >= 0 ? hoveredIndex : activeIndex];
  const detailSide = effectiveModels.length ? dropdownPosition.detailSide : null;
  const { activeDescendantId } = navigation;
  const emptyMessage =
    sections.length && activeEntry ? null : (
      <div
        role="status"
        className="flex items-center justify-center gap-2 px-3 py-5 text-center text-sm text-[var(--theme-text-secondary)]"
      >
        {query.trim() && <SearchX size={16} className="shrink-0" aria-hidden />}
        {t(query.trim() && !sections.length ? 'modelPickerNoResults' : 'appNoModelsAvailable')}
      </div>
    );

  useLayoutEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0;
  }, [activeEntry?.id, activeEntry?.model.providerId]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    const isSearchTarget = event.target === searchRef.current;
    if (isSearchTarget && !['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(event.key)) return;

    if (event.key === 'Escape' && navigation.isOpenRef.current) {
      event.preventDefault();
      closePicker();
      focusTrigger();
      return;
    }
    if (event.target === detailRef.current) return;
    if (hoveredIndex >= 0 && ['ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter', ' '].includes(event.key)) {
      navigation.setActiveIndex(hoveredIndex);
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
        if (isOpen && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closePicker();
      }}
    >
      {renderTrigger({
        isOpen,
        onTriggerClick,
        selectedModel,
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
          className={`absolute z-50 ${dropdownClassName || 'w-full min-w-[280px]'}`}
        >
          <div
            className={`${surface.panel} modal-enter-animation flex overflow-hidden`}
            style={{
              maxHeight: dropdownPosition.height,
              marginRight: detailSide === 'right' ? -DETAIL_WIDTH : undefined,
              marginLeft: detailSide === 'left' ? -DETAIL_WIDTH : undefined,
            }}
          >
            <div className="flex min-w-0 flex-1 flex-col">
              {compact && effectiveModels.length > 1 && (
                <ModelPickerSearchInput
                  compact
                  inputRef={searchRef}
                  listboxId={listboxId}
                  activeDescendantId={activeDescendantId}
                  value={query}
                  onChange={(nextQuery) => {
                    setQuery(nextQuery);
                    setHoveredEntry(null);
                  }}
                />
              )}
              <div
                ref={listboxRef}
                id={listboxId}
                role="listbox"
                tabIndex={-1}
                aria-label={t('commandGroupModels')}
                aria-activedescendant={activeDescendantId}
                style={{ height: sections.length ? navigation.contentHeight || dropdownPosition.height : undefined }}
                className={`relative flex min-h-0 flex-col box-content outline-none ${compact ? 'px-2 pt-0.5 pb-2' : 'px-1.5 pb-2'} ${atBottom ? '' : 'fade-mask-y-b'}`}
              >
                {sections.length > 0 && (
                  <ModelCatalogList
                    sections={sections}
                    variant={compact ? 'compact-picker' : 'picker'}
                    optionIdPrefix={listboxId}
                    renderModelIcon={getModelIcon}
                    isEntrySelected={(entry) => entry.model === selectedModel}
                    activeEntry={activeEntry}
                    onSelectEntry={handleSelectModel}
                    onHoverEntry={setHoveredEntry}
                    onBottomChange={setAtBottom}
                    {...navigation.listProps}
                  />
                )}
              </div>
              {!detailSide && sections.length === 0 && emptyMessage}
            </div>
            {detailSide && (
              <div
                ref={detailRef}
                data-testid="model-picker-detail-hovercard"
                className={`${surface.detail} custom-scrollbar shrink-0 overflow-y-auto overscroll-contain`}
                style={{ width: DETAIL_WIDTH, order: detailSide === 'left' ? -1 : 1 }}
              >
                {activeEntry ? (
                  <ModelDetailCard
                    model={activeEntry.model}
                    selectionStatus={activeEntry.model === selectedModel ? 'selected' : 'preview'}
                    renderModelIcon={getModelIcon}
                  />
                ) : (
                  emptyMessage
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
