import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { resolveAskPanelDockSide, type AskPanelDockSide } from '@/utils/text-selection/askPanelDocking';
import { SELECTION_ASK_PANEL_SIZE_KEY } from '@/constants/storageKeys';
import { readPersistentStorageItem, writePersistentStorageItem } from '@/stores/persistentStorage';
import { safeJsonParse } from '@/utils/safeJsonParse';

const PANEL_DEFAULT_SIZE = { width: 560, height: 420 };
const PANEL_MIN_WIDTH = 340;
const PANEL_MIN_HEIGHT = 320;
const PANEL_MAX_HEIGHT_CAP = 520;
const VIEWPORT_PADDING = 12;
const DOCK_DRAG_MIN_MOVE = 6;
export const PANEL_Z_INDEX = 'z-[10000]';

export type PanelSize = { width: number; height: number };
export type ResizeDir = 'e' | 'w' | 'n' | 's' | 'se' | 'sw' | 'ne' | 'nw';
type PanelPosition = { left: number; top: number };
export type Viewport = PanelPosition & PanelSize;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

const readViewport = (view: Window): Viewport => ({
  left: view.visualViewport?.offsetLeft ?? 0,
  top: view.visualViewport?.offsetTop ?? 0,
  width: view.visualViewport?.width ?? view.innerWidth,
  height: view.visualViewport?.height ?? view.innerHeight,
});

const insetViewport = ({ left, top, width, height }: Viewport): Viewport => {
  const marginX = Math.min(VIEWPORT_PADDING, width / 4);
  const marginY = Math.min(VIEWPORT_PADDING, height / 4);
  return { left: left + marginX, top: top + marginY, width: width - 2 * marginX, height: height - 2 * marginY };
};

const fitSize = (size: PanelSize, bounds: Viewport): PanelSize => ({
  width: Math.min(Math.max(size.width, PANEL_MIN_WIDTH), bounds.width),
  height: Math.min(Math.max(size.height, PANEL_MIN_HEIGHT), bounds.height, PANEL_MAX_HEIGHT_CAP),
});

const fitPosition = ({ left, top }: PanelPosition, size: PanelSize, bounds: Viewport): PanelPosition => ({
  left: clamp(left, bounds.left, bounds.left + bounds.width - size.width),
  top: clamp(top, bounds.top, bounds.top + bounds.height - size.height),
});

const getAnchorPosition = (anchor: DOMRect | null, size: PanelSize, bounds: Viewport): PanelPosition => {
  if (!anchor) {
    return { left: bounds.left + (bounds.width - size.width) / 2, top: bounds.top + (bounds.height - size.height) / 2 };
  }

  const below = anchor.bottom + VIEWPORT_PADDING;
  const above = anchor.top - size.height - VIEWPORT_PADDING;
  return {
    left: anchor.left + (anchor.width - size.width) / 2,
    top: below + size.height > bounds.top + bounds.height && above >= bounds.top ? above : below,
  };
};

const readPreferredSize = (): PanelSize => {
  const raw = readPersistentStorageItem(SELECTION_ASK_PANEL_SIZE_KEY);
  const parsed = raw ? safeJsonParse<Partial<PanelSize> | null>(raw, null) : null;
  if (!parsed || typeof parsed.width !== 'number' || typeof parsed.height !== 'number') return PANEL_DEFAULT_SIZE;
  return Number.isFinite(parsed.width) && Number.isFinite(parsed.height)
    ? { width: parsed.width, height: parsed.height }
    : PANEL_DEFAULT_SIZE;
};

const resizeAxis = (
  start: number,
  length: number,
  movement: number,
  fromStart: boolean,
  minLength: number,
  lowerBound: number,
  upperBound: number,
  cap = Infinity,
) => {
  const available = Math.min(cap, upperBound - lowerBound);
  const minimum = Math.min(minLength, available);
  if (fromStart) {
    const end = start + length;
    const nextStart = clamp(start + movement, lowerBound, Math.min(end, upperBound) - minimum);
    return { size: clamp(end - nextStart, minimum, available), start: nextStart };
  }
  const maximum = Math.max(0, Math.min(available, upperBound - start));
  return { size: clamp(length + movement, Math.min(minimum, maximum), maximum), start };
};

export interface UseAskPanelFloatingOptions {
  anchorRect: DOMRect | null;
  targetWindow: Window;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
}

export const useAskPanelFloating = ({ anchorRect, targetWindow, textareaRef }: UseAskPanelFloatingOptions) => {
  const [viewport, setViewport] = useState(() => readViewport(targetWindow));
  const [preferredSize, setPreferredSize] = useState(readPreferredSize);
  const [placement, setPlacement] = useState<{ anchor: DOMRect | null; point: PanelPosition } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState<ResizeDir | null>(null);
  const [docked, setDocked] = useState<AskPanelDockSide | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    offsetX: number;
    offsetY: number;
    startX: number;
    startY: number;
    pointerId: number;
  } | null>(null);
  const resizeState = useRef<{
    dir: ResizeDir;
    startX: number;
    startY: number;
    point: PanelPosition;
    size: PanelSize;
    preferredSize: PanelSize;
    pointerId: number;
  } | null>(null);
  const focusTimer = useRef<number | undefined>(undefined);

  const bounds = insetViewport(viewport);
  const size = fitSize(preferredSize, bounds);
  const position = fitPosition(
    placement?.anchor === anchorRect ? placement.point : getAnchorPosition(anchorRect, size, bounds),
    size,
    bounds,
  );

  // Temporary viewport changes, including the software keyboard, only affect the displayed size.
  useEffect(() => {
    writePersistentStorageItem(SELECTION_ASK_PANEL_SIZE_KEY, JSON.stringify(preferredSize));
  }, [preferredSize]);

  useLayoutEffect(() => {
    const visualViewport = targetWindow.visualViewport;
    const updateViewport = () => {
      const next = readViewport(targetWindow);
      setViewport((previous) =>
        previous.left === next.left &&
        previous.top === next.top &&
        previous.width === next.width &&
        previous.height === next.height
          ? previous
          : next,
      );
    };
    updateViewport();
    targetWindow.addEventListener('resize', updateViewport);
    visualViewport?.addEventListener('resize', updateViewport);
    visualViewport?.addEventListener('scroll', updateViewport);
    return () => {
      targetWindow.removeEventListener('resize', updateViewport);
      visualViewport?.removeEventListener('resize', updateViewport);
      visualViewport?.removeEventListener('scroll', updateViewport);
      targetWindow.clearTimeout(focusTimer.current);
    };
  }, [targetWindow]);

  const placePanel = useCallback((point: PanelPosition) => setPlacement({ anchor: anchorRect, point }), [anchorRect]);

  const handlePointerDown = useCallback((event: React.PointerEvent) => {
    if (event.button !== 0 || (event.target as Element).closest('button')) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragState.current = {
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const move = (event: PointerEvent) => {
      const drag = dragState.current;
      if (drag?.pointerId !== event.pointerId) return;
      placePanel({ left: event.clientX - drag.offsetX, top: event.clientY - drag.offsetY });
    };
    const finish = (event: PointerEvent) => {
      const drag = dragState.current;
      if (drag?.pointerId !== event.pointerId) return;
      dragState.current = null;
      setIsDragging(false);
      if (
        event.type === 'pointercancel' ||
        Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DOCK_DRAG_MIN_MOVE
      )
        return;

      const rect = panelRef.current?.getBoundingClientRect();
      if (!rect) return;
      const visible = readViewport(targetWindow);
      const side = resolveAskPanelDockSide(rect.left - visible.left, rect.right - visible.left, visible.width);
      placePanel({ left: rect.left, top: rect.top });
      if (side) setDocked(side);
    };

    targetWindow.addEventListener('pointermove', move);
    targetWindow.addEventListener('pointerup', finish);
    targetWindow.addEventListener('pointercancel', finish);
    return () => {
      targetWindow.removeEventListener('pointermove', move);
      targetWindow.removeEventListener('pointerup', finish);
      targetWindow.removeEventListener('pointercancel', finish);
    };
  }, [isDragging, placePanel, targetWindow]);

  const expandFromDock = (focusTextarea?: boolean) => {
    if (!docked) return;
    placePanel({
      top: position.top,
      left: docked === 'right' ? bounds.left + bounds.width - size.width : bounds.left,
    });
    setDocked(null);
    if (focusTextarea) focusTimer.current = targetWindow.setTimeout(() => textareaRef?.current?.focus(), 0);
  };

  const handleResizePointerDown = (dir: ResizeDir) => (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeState.current = {
      dir,
      startX: event.clientX,
      startY: event.clientY,
      point: position,
      size,
      preferredSize,
      pointerId: event.pointerId,
    };
    setIsResizing(dir);
  };

  useEffect(() => {
    if (!isResizing) return;

    const move = (event: PointerEvent) => {
      const resize = resizeState.current;
      if (resize?.pointerId !== event.pointerId) return;
      const limit = insetViewport(readViewport(targetWindow));
      const { point, size: initial, dir } = resize;
      const fromLeft = dir.includes('w');
      const fromTop = dir.includes('n');
      const x =
        fromLeft || dir.includes('e')
          ? resizeAxis(
              point.left,
              initial.width,
              event.clientX - resize.startX,
              fromLeft,
              PANEL_MIN_WIDTH,
              limit.left,
              limit.left + limit.width,
            )
          : { size: initial.width, start: point.left };
      const y =
        fromTop || dir.includes('s')
          ? resizeAxis(
              point.top,
              initial.height,
              event.clientY - resize.startY,
              fromTop,
              PANEL_MIN_HEIGHT,
              limit.top,
              limit.top + limit.height,
              PANEL_MAX_HEIGHT_CAP,
            )
          : { size: initial.height, start: point.top };
      placePanel({ left: x.start, top: y.start });
      setPreferredSize({
        width: x.size === initial.width ? resize.preferredSize.width : x.size,
        height: y.size === initial.height ? resize.preferredSize.height : y.size,
      });
    };
    const finish = (event: PointerEvent) => {
      if (resizeState.current?.pointerId !== event.pointerId) return;
      resizeState.current = null;
      setIsResizing(null);
    };
    targetWindow.addEventListener('pointermove', move);
    targetWindow.addEventListener('pointerup', finish);
    targetWindow.addEventListener('pointercancel', finish);
    return () => {
      targetWindow.removeEventListener('pointermove', move);
      targetWindow.removeEventListener('pointerup', finish);
      targetWindow.removeEventListener('pointercancel', finish);
    };
  }, [isResizing, placePanel, targetWindow]);

  const handleResetSize = () => {
    placePanel(position);
    setPreferredSize(PANEL_DEFAULT_SIZE);
  };

  return {
    position,
    size,
    viewport,
    panelRef,
    isDragging,
    isResizing,
    docked,
    handlePointerDown,
    handleResizePointerDown,
    handleResetSize,
    expandFromDock,
  };
};
