import { Suspense, useCallback, useContext, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { PanelsTopLeft, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
import { useResponsiveValue } from '@/hooks/ui/useDevice';
import { useImageNavigation } from '@/hooks/ui/useImageNavigation';
import { CHAT_INPUT_TEXTAREA_SELECTOR, HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX } from '@/constants/layout';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import { Modal } from '@/components/shared/Modal';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import {
  canPreviewChatFile,
  ChatPreviewContext,
  type CapturedReadingPosition,
  type ChatPreviewRequest,
} from './ChatPreviewContext';

const LazyFilePreviewModal = lazyNamedComponent(
  () => import('@/components/modals/FilePreviewModal'),
  'FilePreviewModal',
);
const LazyOpenUiVisualPreview = lazyNamedComponent(
  () => import('@/components/message/blocks/OpenUiAnswerBlock'),
  'OpenUiVisualPreview',
);

const MIN_DOCK_LAYOUT_WIDTH = 704;

interface ChatPreviewProps {
  request: ChatPreviewRequest;
  trigger: HTMLElement | null;
  containerRef: RefObject<HTMLDivElement | null>;
  openingReadingPosition?: CapturedReadingPosition;
  onClose: () => void;
}

export function ChatPreview({ request, trigger, containerRef, openingReadingPosition, onClose }: ChatPreviewProps) {
  const { t } = useI18n();
  const { document: targetDocument, window: targetWindow } = useWindowContext();
  const captureReadingPosition = useContext(ChatPreviewContext)?.captureReadingPosition;
  const isDesktop = useResponsiveValue(false, true, HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX - 1);
  const [canDock, setCanDock] = useState(() => (containerRef.current?.clientWidth ?? 0) >= MIN_DOCK_LAYOUT_WIDTH);
  const docked = isDesktop && canDock;
  const dockRef = useRef<HTMLElement>(null);
  const visualDialogContentRef = useRef<HTMLDivElement>(null);
  const visualScroll = useRef({ top: 0, left: 0 });
  // Switching between the dock and the fullscreen modal remounts both scroll containers.
  const restoreVisualScroll = useCallback((viewport: HTMLDivElement | null) => {
    if (!viewport) return;
    viewport.scrollTop = visualScroll.current.top;
    const table = viewport.querySelector<HTMLElement>('[data-horizontal-scroll]');
    if (table) table.scrollLeft = visualScroll.current.left;
  }, []);
  const returnFocusRef = useRef(trigger);
  const [file, setFile] = useState(() => (request.kind === 'file' ? request.file : null));
  const [pdfPage, setPdfPage] = useState<number | null>(null);
  const [gallery] = useState(() =>
    request.kind === 'file' ? (request.gallery?.filter(canPreviewChatFile) ?? []) : [],
  );
  const selectFile = useCallback((nextFile: typeof file) => {
    if (!nextFile) return;
    setPdfPage(null);
    setFile(nextFile);
    // Gallery controls remount with each file. Keep focus in the dock while they change.
    dockRef.current?.focus({ preventScroll: true });
  }, []);
  const { hasPrev, hasNext, handlePrev, handleNext } = useImageNavigation(gallery, file, selectFile);
  const visualLabel = t('visualPreviewTitle');
  const label = request.kind === 'openui' ? visualLabel : `${t('preview')} · ${file?.name ?? request.file.name}`;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const updateWidth = () => setCanDock(container.clientWidth >= MIN_DOCK_LAYOUT_WIDTH);
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef]);

  useLayoutEffect(() => {
    if (!docked) {
      openingReadingPosition?.cancel();
      return;
    }
    dockRef.current?.focus({ preventScroll: true });
    // A fullscreen modal restores its trigger during cleanup after the dock mounts.
    const frame = targetWindow.requestAnimationFrame(() => {
      dockRef.current?.focus({ preventScroll: true });
      openingReadingPosition?.restore();
    });
    return () => targetWindow.cancelAnimationFrame(frame);
  }, [docked, openingReadingPosition, targetWindow]);

  const close = useCallback(() => {
    const readingPosition = docked ? captureReadingPosition?.current?.() : undefined;
    const scroller =
      request.kind === 'openui'
        ? containerRef.current?.querySelector<HTMLElement>('.chat-message-list-scroller')
        : null;
    // The modal uses this fallback if its original trigger was virtualized.
    if (scroller) returnFocusRef.current = scroller;
    onClose();
    if (!docked) return;

    targetWindow.requestAnimationFrame(() => {
      readingPosition?.restore();
      if (targetDocument.activeElement !== targetDocument.body) return;
      if (!trigger?.isConnected || trigger.closest('[inert]')) {
        const fallback = scroller ?? containerRef.current?.querySelector<HTMLElement>(CHAT_INPUT_TEXTAREA_SELECTOR);
        fallback?.focus({ preventScroll: true });
        return;
      }
      trigger.focus({ preventScroll: true });
      // Virtuoso can still remove the focused button as it measures the wider rows.
      if (!scroller) return;
      const recoverFocus = () => {
        if (!trigger.isConnected && targetDocument.activeElement === targetDocument.body) {
          scroller.focus({ preventScroll: true });
        }
      };
      trigger.addEventListener('blur', () => queueMicrotask(recoverFocus), { once: true });
    });
  }, [captureReadingPosition, containerRef, docked, onClose, request.kind, targetDocument, targetWindow, trigger]);

  const loading = (
    <div
      className="grid h-full min-h-32 place-items-center px-4 text-sm text-[var(--theme-text-secondary)]"
      role="status"
    >
      {t('sidePanelLoadingPreview')}
    </div>
  );
  const contents =
    request.kind === 'file' ? (
      <LazyFilePreviewModal
        file={file}
        onClose={close}
        onPrev={handlePrev}
        onNext={handleNext}
        hasPrev={hasPrev}
        hasNext={hasNext}
        docked={docked}
        returnFocusRef={returnFocusRef}
        initialPdfPage={pdfPage}
        onPdfPageChange={setPdfPage}
      />
    ) : (
      <div
        ref={visualDialogContentRef}
        tabIndex={-1}
        className="flex h-full min-h-0 flex-col bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)] outline-none"
      >
        <header className="flex min-h-13 shrink-0 items-center gap-2.5 border-b border-[var(--theme-border-secondary)] px-3 sm:px-4">
          <PanelsTopLeft size={16} className="shrink-0 text-[var(--theme-text-secondary)]" aria-hidden="true" />
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{visualLabel}</h2>
          <button
            type="button"
            onClick={close}
            aria-label={t('sidePanelClose')}
            title={t('sidePanelClose')}
            className={`grid size-10 pointer-coarse:size-11 shrink-0 place-items-center rounded-lg text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </header>
        <div
          ref={restoreVisualScroll}
          onScrollCapture={(event) => {
            // Resizing the modal can clamp both offsets before the dock is mounted.
            if (
              !docked &&
              targetWindow.innerWidth >= HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX &&
              (containerRef.current?.clientWidth ?? 0) >= MIN_DOCK_LAYOUT_WIDTH
            )
              return;
            const target = event.target;
            if (target === event.currentTarget) visualScroll.current.top = event.currentTarget.scrollTop;
            else if (target instanceof HTMLElement && target.hasAttribute('data-horizontal-scroll')) {
              visualScroll.current.left = target.scrollLeft;
            }
          }}
          className="min-h-0 flex-1 overflow-auto overscroll-contain p-4 sm:p-6"
        >
          <div className="markdown-body mx-auto w-full max-w-5xl">
            <Suspense fallback={loading}>
              <LazyOpenUiVisualPreview {...request} />
            </Suspense>
          </div>
        </div>
      </div>
    );

  if (!docked) {
    return request.kind === 'file' ? (
      <Suspense fallback={null}>{contents}</Suspense>
    ) : (
      <Modal
        isOpen
        onClose={close}
        noPadding
        contentClassName="h-full w-full"
        ariaLabel={label}
        initialFocusRef={visualDialogContentRef}
        returnFocusRef={returnFocusRef}
      >
        {contents}
      </Modal>
    );
  }

  return (
    <aside
      ref={dockRef}
      tabIndex={-1}
      aria-label={label}
      data-chat-preview={request.kind}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
        if (!event.currentTarget.contains(targetDocument.activeElement)) return;
        if (targetDocument.querySelector('[aria-modal="true"], [role="menu"], [role="listbox"]')) return;
        event.preventDefault();
        close();
      }}
      className="relative z-40 h-full w-[min(46%,42rem)] min-w-0 shrink-0 border-l border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] outline-none"
    >
      <Suspense fallback={loading}>{contents}</Suspense>
    </aside>
  );
}
