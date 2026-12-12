/*
 * 虚拟化分工说明
 *
 * 本组件的刻度滑轨是定步长的等高元素队列（每格步长固定、没有展开态），
 * 因此直接用 @tanstack/react-virtual 的 useVirtualizer 管理：步长已知时
 * 偏移计算是闭式公式，不需要逐项测量 DOM，也不需要处理高度变化带来的
 * 布局修正；同时它支持把定位请求下放到命令式 scrollBy 和步进控制上，
 * 这条滑轨的跟随逻辑（active 居中、初始定位）正好落在这一侧，接入成本低。
 *
 * 动态高度的长列表（不是等高队列、单项内容高低不一）则用 react-virtuoso。
 * 这类列表需要按真实内容测量并在高度变化时重新定位，virtuoso 已把测量、
 * 可视区计算和滚动修正封装好；若用 tanstack 自行实现，需要额外维护测量
 * 缓存、范围提取和纠偏逻辑，复杂度和出错面都会更大。
 *
 * 一句话分工：定步长的刻度滑轨用 tanstack，动态高度的列表用 virtuoso。
 * 前者换取的是可预测偏移和更轻的实现，后者换取的是对变高内容的开箱支持。
 */
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ForwardedRef,
} from 'react';
import {
  defaultRangeExtractor,
  elementScroll,
  observeElementOffset,
  useVirtualizer,
  type Range,
} from '@tanstack/react-virtual';
import type { TurnNavigationItem } from './hooks/useTurnNavigationItems';
import css from './TurnNavigator.module.css';

export interface TurnNavigatorProps {
  readonly items: readonly TurnNavigationItem[];
  readonly activeTurn: number | null;
  /** Turn whose jump is still paging history in; its mark pulses. */
  readonly busyTurn?: number | null;
  readonly onNavigate: (item: TurnNavigationItem) => void;
  readonly chatInputHeight?: number;
  readonly t: (key: string, params?: Record<string, string | number>) => string;
}

/** Imperative controls for known turns; unknown turn numbers are ignored. */
export interface TurnNavigatorHandle {
  /** @param turn - turn to activate through the navigation callback. */
  activateTurn(turn: number): void;
  /** @param turn - turn to center in the rail without navigating the transcript. */
  scrollToTurn(turn: number): void;
}

/** Fixed pitch between neighbouring marks; overflow scrolls inside the frame. */
const TURN_SPACING_PX = 10;
/** Rail padding above the first mark and below the last one, per end. */
const RAIL_INSET_PX = 6;
/** Fade band the mask reserves at a scrollable end. */
const FADE_PX = 24;

function preferredScrollBehavior(): 'auto' | 'smooth' {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

interface TurnMarkProps extends Pick<TurnNavigatorProps, 'onNavigate' | 't'> {
  readonly item: TurnNavigationItem;
  readonly index: number;
  readonly active: boolean;
  readonly busy: boolean;
  readonly previewId: string | undefined;
  readonly registerElement: (element: HTMLButtonElement | null) => void;
  readonly onPreview: (turn: number | null) => void;
  readonly onFocusChange: (turn: number | null) => void;
}

const TurnMark = memo(function TurnMark({
  item,
  index,
  active,
  busy,
  previewId,
  registerElement,
  onNavigate,
  onPreview,
  onFocusChange,
  t,
}: TurnMarkProps) {
  const isUnloaded = item.anchor?.kind === 'unloaded';
  const classes = [css.mark];
  if (isUnloaded) classes.push(css.markUnloaded);
  if (active) classes.push(css.markActive);
  else if (previewId !== undefined) classes.push(css.markPreview);
  if (busy) classes.push(css.markBusy);

  return (
    <button
      ref={registerElement}
      data-index={index}
      type="button"
      className={classes.join(' ')}
      aria-label={t(isUnloaded ? 'turnNavigationJumpLoad' : 'turnNavigationJump', { turn: item.turn })}
      aria-current={active ? 'true' : undefined}
      aria-busy={busy ? 'true' : undefined}
      aria-describedby={previewId}
      onPointerMove={() => {
        onPreview(item.turn);
      }}
      onClick={() => {
        onNavigate(item);
      }}
      onFocus={() => {
        onFocusChange(item.turn);
      }}
      onBlur={() => {
        onFocusChange(null);
      }}
    />
  );
});

function TurnNavigatorRail(
  { items, activeTurn, busyTurn = null, onNavigate, chatInputHeight, t }: TurnNavigatorProps,
  ref: ForwardedRef<TurnNavigatorHandle>,
) {
  const [previewTurn, setPreviewTurn] = useState<number | null>(null);
  const [focusedTurn, setFocusedTurn] = useState<number | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const initialization = useRef({
    placed: false,
    index: 0,
    follow: null as { index: number; count: number; height: number } | null,
    publishOffset: null as ((offset: number, scrolling: boolean) => void) | null,
  });
  /** While the pointer works the rail, follow must not move it under the hand. */
  const pointerInsideRef = useRef(false);
  const previewId = useId();

  const turnIndexes = useMemo(() => {
    const indexes = new Map<number, number>();
    items.forEach((item, index) => {
      indexes.set(item.turn, index);
    });
    return indexes;
  }, [items]);

  const activeIndex = activeTurn === null ? undefined : turnIndexes.get(activeTurn);
  useLayoutEffect(() => {
    initialization.current.index = activeIndex ?? 0;
  }, [activeIndex]);

  const focusedIndex = focusedTurn === null ? undefined : turnIndexes.get(focusedTurn);
  const previewIndex = previewTurn === null ? undefined : turnIndexes.get(previewTurn);

  const onFocusChange = useCallback((turn: number | null) => {
    setFocusedTurn(turn);
    setPreviewTurn(turn);
  }, []);

  const virtualizer = useVirtualizer<HTMLDivElement, HTMLButtonElement>({
    count: items.length,
    enabled: items.length >= 2,
    directDomUpdates: true,
    directDomUpdatesMode: 'transform',
    useScrollendEvent: true,
    getScrollElement: useCallback(() => scrollerRef.current, []),
    getItemKey: useCallback((index: number) => items[index]?.turn ?? index, [items]),
    estimateSize: () => TURN_SPACING_PX,
    measureElement: () => TURN_SPACING_PX,
    initialRect: { width: 28, height: 300 },
    initialOffset: 0,
    scrollToFn: (offset, options, instance) => {
      if (initialization.current.placed) elementScroll(offset, options, instance);
    },
    observeElementOffset: (instance, notify) => {
      initialization.current.publishOffset = notify;
      const dispose = observeElementOffset(instance, notify);
      return () => {
        dispose?.();
        initialization.current.placed = false;
        initialization.current.follow = null;
        initialization.current.publishOffset = null;
      };
    },
    observeElementRect: (instance, notify) => {
      const element = instance.scrollElement;
      const Observer =
        instance.targetWindow?.ResizeObserver ?? (typeof ResizeObserver !== 'undefined' ? ResizeObserver : undefined);
      if (element === null || Observer === undefined) return;
      const observer = new Observer(([entry]) => {
        if (entry === undefined) return;
        const box = entry.borderBoxSize?.[0];
        const rect = {
          width: Math.round(box?.inlineSize ?? entry.contentRect.width),
          height: Math.round(box?.blockSize ?? entry.contentRect.height),
        };
        const initial = initialization.current;
        if (!initial.placed && rect.height > 0) {
          const max = Math.max(0, instance.getTotalSize() - rect.height);
          const center = initial.index * TURN_SPACING_PX + RAIL_INSET_PX;
          const target = Math.max(0, Math.min(max, center - rect.height / 2));
          initial.placed = true;
          initial.follow = { index: initial.index, count: instance.options.count, height: rect.height };
          element.scrollTop = target;
          initial.publishOffset?.(target, false);
        }
        notify(rect);
      });
      observer.observe(element, { box: 'border-box' });
      return () => {
        observer.disconnect();
      };
    },
    paddingStart: RAIL_INSET_PX - TURN_SPACING_PX / 2,
    paddingEnd: RAIL_INSET_PX - TURN_SPACING_PX / 2,
    scrollPaddingStart: FADE_PX,
    scrollPaddingEnd: FADE_PX,
    overscan: 3,
    rangeExtractor: useCallback(
      (range: Range) => {
        const indexes = defaultRangeExtractor(range);
        if (focusedIndex !== undefined) {
          const last = Math.min(range.count - 1, focusedIndex + 1);
          for (let index = Math.max(0, focusedIndex - 1); index <= last; index++) {
            if (!indexes.includes(index)) indexes.push(index);
          }
          indexes.sort((left, right) => left - right);
        }
        return indexes;
      },
      [focusedIndex],
    ),
  });

  const scrollTop = virtualizer.scrollOffset ?? 0;
  const viewHeight = virtualizer.scrollRect?.height ?? 0;
  const virtualItems = virtualizer.getVirtualItems();

  const scrollToIndex = useCallback(
    (
      index: number,
      reveal: 'if-needed' | 'always',
      behavior: 'auto' | 'smooth' | 'instant' = preferredScrollBehavior(),
    ): void => {
      const item = virtualizer.measurementsCache[index];
      const height = virtualizer.scrollRect?.height ?? 0;
      if (item === undefined || height <= 0) return;
      const current = virtualizer.scrollOffset ?? 0;
      const center = item.start + item.size / 2;
      if (reveal === 'if-needed') {
        const { scrollPaddingStart, scrollPaddingEnd } = virtualizer.options;
        if (center >= current + scrollPaddingStart && center <= current + height - scrollPaddingEnd) return;
      }
      const target = center - height / 2;
      const max = Math.max(0, virtualizer.getTotalSize() - height);
      const delta = Math.max(0, Math.min(max, target)) - current;
      if (delta !== 0) virtualizer.scrollBy(delta, { behavior });
    },
    [virtualizer],
  );

  useImperativeHandle(
    ref,
    (): TurnNavigatorHandle => ({
      activateTurn(turn) {
        const index = turnIndexes.get(turn);
        const item = index === undefined ? undefined : items[index];
        if (item !== undefined) onNavigate(item);
      },
      scrollToTurn(turn) {
        const index = turnIndexes.get(turn);
        if (index !== undefined) scrollToIndex(index, 'always');
      },
    }),
    [items, turnIndexes, onNavigate, scrollToIndex],
  );

  useEffect(() => {
    if (viewHeight <= 0) {
      initialization.current.follow = null;
      return;
    }
    if (activeIndex === undefined || pointerInsideRef.current) return;
    const previous = initialization.current.follow;
    if (previous?.index === activeIndex && previous.count === items.length && previous.height === viewHeight) return;
    initialization.current.follow = { index: activeIndex, count: items.length, height: viewHeight };
    const behavior =
      previous?.count === items.length && previous.height === viewHeight ? preferredScrollBehavior() : 'instant';
    scrollToIndex(activeIndex, 'if-needed', behavior);
  }, [activeIndex, items.length, viewHeight, scrollToIndex]);

  if (items.length < 2) return null;
  const preview = previewIndex === undefined ? undefined : items[previewIndex];
  const previewPosition = virtualItems.find((item) => item.index === previewIndex);
  const fadeClasses = [css.scroller];
  if (scrollTop > 1) fadeClasses.push(css.fadeTop);
  if (viewHeight > 0 && scrollTop + viewHeight < virtualizer.getTotalSize() - 1) fadeClasses.push(css.fadeBottom);
  const slotStyle: CSSProperties = chatInputHeight
    ? ({ '--chat-input-height': `${chatInputHeight}px` } as CSSProperties)
    : ({} as CSSProperties);

  return (
    <div className={css.slot} style={slotStyle}>
      <nav
        className={css.frame}
        aria-label={t('turnNavigationLabel')}
        onPointerEnter={() => {
          pointerInsideRef.current = true;
        }}
        onPointerLeave={() => {
          pointerInsideRef.current = false;
          setPreviewTurn(null);
        }}
        onMouseLeave={() => {
          pointerInsideRef.current = false;
          setPreviewTurn(null);
        }}
      >
        <div ref={scrollerRef} className={fadeClasses.join(' ')}>
          <div ref={virtualizer.containerRef} className={css.marks}>
            {virtualItems.map(({ index, key }) => {
              const item = items[index];
              if (item === undefined) return null;
              return (
                <TurnMark
                  key={key}
                  item={item}
                  index={index}
                  active={item.turn === activeTurn}
                  busy={item.turn === busyTurn}
                  previewId={item.turn === previewTurn ? previewId : undefined}
                  registerElement={virtualizer.measureElement}
                  onNavigate={onNavigate}
                  onPreview={setPreviewTurn}
                  onFocusChange={onFocusChange}
                  t={t}
                />
              );
            })}
          </div>
        </div>
        {preview !== undefined && previewPosition !== undefined && (
          <div
            id={previewId}
            role="tooltip"
            className={css.preview}
            style={
              {
                '--turn-preview-center': `${String(previewPosition.start + previewPosition.size / 2 - scrollTop)}px`,
              } as CSSProperties
            }
          >
            <div className={css.previewPrompt}>{preview.prompt || t('turnNavigationTurn', { turn: preview.turn })}</div>
            {preview.response !== '' && <div className={css.previewResponse}>{preview.response}</div>}
          </div>
        )}
      </nav>
    </div>
  );
}

/**
 * Fixed-pitch virtual turn rail with independent activation and scroll controls.
 */
export const TurnNavigator = memo(forwardRef(TurnNavigatorRail));
