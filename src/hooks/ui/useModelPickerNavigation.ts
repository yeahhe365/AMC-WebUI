import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { VirtuosoHandle } from 'react-virtuoso';
import { useWindowContext } from '@/contexts/WindowContext';
import { useListboxNavigation } from './useListboxNavigation';
import type { ModelCatalogEntry } from '@/utils/model/modelCatalog';

export function useModelPickerNavigation(
  entries: ModelCatalogEntry[],
  isSelected: (entry: ModelCatalogEntry) => boolean,
  onSelect: (entry: ModelCatalogEntry) => void,
  query: string,
  initiallyOpen = false,
) {
  const { window: targetWindow } = useWindowContext();
  const virtualRef = useRef<VirtuosoHandle>(null);
  const listRef = useRef<HTMLElement | null>(null);
  // Virtualization can unmount the active row while the user scrolls manually.
  const [activeOption, setActiveOption] = useState<HTMLButtonElement | null>(null);
  const [contentHeight, setContentHeight] = useState(0);
  const onScrollerReady = useCallback((scroller: HTMLElement | null) => {
    listRef.current = scroller;
    if (!scroller) setContentHeight(0);
  }, []);

  const selectableIndexes = useMemo(
    () => entries.flatMap((entry, index) => (entry.model.unavailable ? [] : [index])),
    [entries],
  );
  const first = selectableIndexes[0] ?? -1;
  const last = selectableIndexes.at(-1) ?? -1;
  const initialIndex = () =>
    query.trim() ? first : (selectableIndexes.find((index) => isSelected(entries[index])) ?? first);

  const navigation = useListboxNavigation({
    initiallyOpen,
    getInitialActiveIndex: initialIndex,
    getRelativeActiveIndex: (currentIndex, direction) => {
      if (selectableIndexes.length === 0) return -1;
      const position = selectableIndexes.indexOf(currentIndex);
      if (position === -1) return direction === 1 ? first : last;
      return selectableIndexes[(position + direction + selectableIndexes.length) % selectableIndexes.length];
    },
    getFirstActiveIndex: () => first,
    getLastActiveIndex: () => last,
    onSelectActiveIndex: (index) => {
      const targetIndex = index === -1 ? first : index;
      const entry = entries[targetIndex];
      if (!entry || entry.model.unavailable) return;
      const scroller = listRef.current;
      if (scroller?.clientHeight) {
        const viewport = scroller.getBoundingClientRect();
        const option = activeOption?.getBoundingClientRect();
        if (!option) {
          virtualRef.current?.scrollToIndex({ index: targetIndex, align: 'center' });
          return;
        }
        // After manual scrolling only a sliver of the highlighted row may be visible.
        // Center the button itself, since its virtual row can also contain a group heading.
        const visibleHeight = Math.min(viewport.bottom, option.bottom) - Math.max(viewport.top, option.top);
        if (visibleHeight < Math.min(viewport.height, option.height) / 2) {
          scroller.scrollTop += (option.top + option.bottom - viewport.top - viewport.bottom) / 2;
          return;
        }
      }
      onSelect(entry);
    },
  });

  // Reset only when the query changes, preserving keyboard moves as the list rerenders.
  const previousQuery = useRef(query);
  useLayoutEffect(() => {
    if (previousQuery.current === query) return;
    previousQuery.current = query;
    if (listRef.current) listRef.current.scrollTop = 0;
    if (navigation.isOpen) navigation.setActiveIndex(initialIndex());
  });

  // Virtuoso measures a new scroller on open and after a search with no results.
  // Later size estimates during manual scrolling must not pull the selection back.
  const { activeIndex, isOpen } = navigation;
  const measured = contentHeight > 0;
  const restoringSelection = Boolean(entries[activeIndex] && isSelected(entries[activeIndex]));
  useLayoutEffect(() => {
    if (!isOpen || activeIndex < 0 || !measured) return;
    const frame = targetWindow.requestAnimationFrame(() => {
      virtualRef.current?.scrollIntoView({ index: activeIndex, align: restoringSelection ? 'center' : undefined });
    });
    return () => targetWindow.cancelAnimationFrame(frame);
  }, [activeIndex, isOpen, query, targetWindow, measured, restoringSelection]);

  // A shorter viewport (e.g. the on-screen keyboard) can hide a previously visible row.
  // Leave the scroll position alone if the user had already scrolled past it.
  useLayoutEffect(() => {
    const scroller = listRef.current;
    if (!scroller || !activeOption || typeof ResizeObserver === 'undefined') return;
    let previousHeight = 0;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const oldHeight = previousHeight;
      previousHeight = contentRect.height;
      if (!contentRect.height || contentRect.height >= oldHeight) return;
      const viewport = scroller.getBoundingClientRect();
      const option = activeOption.getBoundingClientRect();
      const top = option.top - viewport.top;
      if (top >= 0 && top < oldHeight && option.bottom > viewport.bottom) {
        scroller.scrollTop += Math.ceil(Math.min(top, option.bottom - viewport.bottom));
      }
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [activeOption]);

  return {
    ...navigation,
    contentHeight,
    activeDescendantId: activeOption?.id,
    listProps: {
      virtualRef,
      activeOptionRef: setActiveOption,
      onScrollerReady,
      onContentHeightChange: setContentHeight,
    },
  };
}
