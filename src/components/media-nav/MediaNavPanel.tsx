import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useChatStore } from '@/stores/chatStore';
import {
  MEDIA_NAV_DEFAULT_WIDTH,
  MEDIA_NAV_MIN_WIDTH,
  MEDIA_NAV_STORAGE_KEY,
  resolveMediaNavMaxWidth,
  useMediaNavStore,
  type MediaNavKind,
} from '@/stores/mediaNavStore';
import { collectSessionMediaFiles, formatMediaNavDisplayName } from '@/utils/media-nav/sessionMediaFiles';
import { useIsMobile } from '@/hooks/ui/useDevice';
import { useFocusTrap } from '@/hooks/ui/useFocusTrap';
import { Z_INDEX_SIDE_PANEL_MOBILE, Z_INDEX_TOPMOST_OVERLAY } from '@/constants/layout';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import type { UploadedFile } from '@/types';
import { applyMediaNavKindToSettings } from '@/utils/media-nav/mediaNavSettings';
import { collapseSidebarIfNarrowScreen, restoreSidebarIfAutoCollapsed } from '@/utils/media-nav/mediaNavResponsive';
import { focusChatInput } from '@/utils/chat-input/focus';
import { MediaNavView } from './MediaNavView';
import { ImageViewer } from '@/components/shared/file-preview/ImageViewer';

const LazyPdfViewer = lazyNamedComponent(() => import('@/components/shared/file-preview/PdfViewerEntry'), 'PdfViewer');

interface MediaEntry {
  file: UploadedFile;
  kind: MediaNavKind;
}

/**
 * Resizable right-hand panel hosting the media navigation viewers (PDF, video, audio, and image).
 * Sits next to the chat area in MainContent's flex row; the chat
 * shrinks while it is open. On mobile it takes over the full screen.
 */
const MediaNavPanelComponent: React.FC = () => {
  const { t } = useI18n();
  const isMobile = useIsMobile();

  const isOpen = useMediaNavStore((state) => state.isOpen);
  const width = useMediaNavStore((state) => state.width);
  const activeFileId = useMediaNavStore((state) => state.activeFileId);
  const openKind = useMediaNavStore((state) => state.openKind);
  const targetPage = useMediaNavStore((state) => state.targetPage);
  const highlight = useMediaNavStore((state) => state.highlight);
  const imageHighlight = useMediaNavStore((state) => state.imageHighlight);
  const consumeTargetPage = useMediaNavStore((state) => state.consumeTargetPage);
  const setPage = useMediaNavStore((state) => state.setPage);
  const setActiveFile = useMediaNavStore((state) => state.setActiveFile);
  const setWidth = useMediaNavStore((state) => state.setWidth);
  const close = useMediaNavStore((state) => state.close);
  const selectedFiles = useChatStore((state) => state.selectedFiles);
  const activeMessages = useChatStore((state) => state.activeMessages);
  const setCurrentChatSettings = useChatStore((state) => state.setCurrentChatSettings);

  const handleClose = useCallback(() => {
    close();
    focusChatInput(0, { caret: 'end', retries: 4 });
  }, [close]);

  const media = useMemo(() => collectSessionMediaFiles(selectedFiles, activeMessages), [selectedFiles, activeMessages]);
  const entries: MediaEntry[] = useMemo(
    () => [
      ...media.pdfs.map((file) => ({ file, kind: 'pdf' as const })),
      ...media.videos.map((file) => ({ file, kind: 'video' as const })),
      ...media.audios.map((file) => ({ file, kind: 'audio' as const })),
      ...media.images.map((file) => ({ file, kind: 'image' as const })),
    ],
    [media],
  );

  const [isResizing, setIsResizing] = useState(false);
  const isResizingRef = useRef(false);
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useFocusTrap(panelRef, isMobile && isOpen, {
    initialFocusRef: closeButtonRef,
    onEscape: handleClose,
  });

  // Keep the active document valid. When the panel was opened from (or jumped
  // to) a specific navigation kind, prefer the first file of that kind;
  // if openKind is specified and no files match, clear the active file.
  // When openKind is unspecified, fall back to the first available file.
  useEffect(() => {
    if (entries.length === 0) {
      if (activeFileId !== null) setActiveFile(null);
      return;
    }
    if (openKind) {
      const matchingKindEntries = entries.filter((entry) => entry.kind === openKind);
      if (matchingKindEntries.length === 0) {
        if (activeFileId !== null) setActiveFile(null);
        return;
      }
      const activeEntry = matchingKindEntries.find((entry) => entry.file.id === activeFileId);
      if (!activeEntry) {
        setActiveFile(matchingKindEntries[0].file.id);
      }
      return;
    }

    const activeEntry = entries.find((entry) => entry.file.id === activeFileId);
    if (!activeEntry) {
      setActiveFile(entries[0].file.id);
    }
  }, [entries, activeFileId, openKind, setActiveFile]);

  // When media navigation panel is opened on narrow screens (<= 1536px),
  // automatically collapse the history sidebar to protect the chat layout width.
  // When closing, restore the sidebar if it was automatically collapsed.
  useEffect(() => {
    if (isOpen) {
      collapseSidebarIfNarrowScreen();
    }
    return () => {
      restoreSidebarIfAutoCollapsed();
    };
  }, [isOpen]);

  const activeEntry: MediaEntry | undefined = useMemo(() => {
    if (openKind) {
      const matching = entries.filter((entry) => entry.kind === openKind);
      if (matching.length === 0) return undefined;
      return matching.find((entry) => entry.file.id === activeFileId) ?? matching[0];
    }
    return entries.find((entry) => entry.file.id === activeFileId) ?? entries[0];
  }, [entries, activeFileId, openKind]);
  const isPdfActive = activeEntry ? activeEntry.kind === 'pdf' : openKind === 'pdf' || openKind === null;

  const startResizing = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    setIsResizing(true);
    isResizingRef.current = true;
  }, []);

  const stopResizing = useCallback(() => {
    setIsResizing(false);
    isResizingRef.current = false;
    const currentWidth = useMediaNavStore.getState().width;
    setWidth(currentWidth, { persist: true });
  }, [setWidth]);

  const resetWidth = useCallback(() => {
    setWidth(MEDIA_NAV_DEFAULT_WIDTH);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(MEDIA_NAV_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, [setWidth]);

  const resize = useCallback(
    (mouseEvent: MouseEvent) => {
      if (isResizingRef.current) {
        setWidth(window.innerWidth - mouseEvent.clientX, { persist: false });
      }
    },
    [setWidth],
  );

  useEffect(() => {
    const handleWindowResize = () => {
      const currentWidth = useMediaNavStore.getState().width;
      const maxWidth = resolveMediaNavMaxWidth();
      if (currentWidth > maxWidth) {
        setWidth(maxWidth);
      }
    };
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, [setWidth]);

  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', resize);
      window.addEventListener('mouseup', stopResizing);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    } else {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
    return () => {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, resize, stopResizing]);

  if (!isOpen) return null;

  return (
    <>
      {isResizing && (
        <div
          className={`fixed inset-0 ${Z_INDEX_TOPMOST_OVERLAY} bg-transparent cursor-col-resize`}
          style={{ touchAction: 'none' }}
        />
      )}

      <aside
        data-testid="media-nav-panel"
        ref={panelRef}
        role={isMobile ? 'dialog' : undefined}
        aria-modal={isMobile ? true : undefined}
        aria-label={isMobile ? t('mediaNavPanelTitle') : undefined}
        className={`h-full flex flex-col bg-[var(--theme-bg-secondary)] border-l border-[var(--theme-border-primary)] shadow-2xl flex-shrink-0 z-40 slide-in-right-animate ${
          isMobile ? `fixed inset-0 w-full ${Z_INDEX_SIDE_PANEL_MOBILE}` : 'relative'
        }`}
        style={{ width: isMobile ? '100%' : `${width}px` }}
      >
        {!isMobile && (
          <div
            data-testid="medianav-resize-handle"
            role="separator"
            aria-label={t('sidePanelDragResize')}
            aria-orientation="vertical"
            aria-valuenow={width}
            aria-valuemin={MEDIA_NAV_MIN_WIDTH}
            aria-valuemax={resolveMediaNavMaxWidth()}
            tabIndex={0}
            onMouseDown={startResizing}
            onDoubleClick={resetWidth}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft') {
                event.preventDefault();
                setWidth(Math.min(width + 20, resolveMediaNavMaxWidth()));
              } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                setWidth(Math.max(width - 20, MEDIA_NAV_MIN_WIDTH));
              } else if (event.key === 'Home') {
                event.preventDefault();
                resetWidth();
              }
            }}
            className={`absolute left-0 top-0 bottom-0 w-2 -ml-1 z-50 cursor-col-resize flex items-center justify-center group select-none transition-colors hover:bg-[var(--theme-bg-accent)]/20 active:bg-[var(--theme-bg-accent)]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] ${
              isResizing ? 'bg-[var(--theme-bg-accent)]/30' : 'bg-transparent'
            }`}
            title={t('sidePanelDragResize')}
          >
            <div className="z-10 h-8 w-1 rounded-full bg-[var(--theme-border-secondary)] transition-all group-hover:scale-y-110 group-hover:bg-[var(--theme-bg-accent)]" />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-3 h-12 border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-[var(--theme-text-primary)] flex-shrink-0">
              {t('mediaNavPanelTitle')}
            </span>
            {entries.length > 1 && (
              <select
                value={activeEntry?.file.id ?? ''}
                onChange={(event) => {
                  const entry = entries.find((candidate) => candidate.file.id === event.target.value);
                  if (entry) {
                    setActiveFile(entry.file.id);
                    useMediaNavStore.setState({ openKind: entry.kind });
                    setCurrentChatSettings((previousSettings) =>
                      applyMediaNavKindToSettings(previousSettings, entry.kind),
                    );
                  }
                }}
                aria-label={t('mediaNavPanelTitle')}
                className="min-w-0 max-w-[220px] truncate text-xs rounded-md border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)] text-[var(--theme-text-primary)] px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[var(--theme-border-focus)]"
              >
                {media.pdfs.length > 0 && (
                  <optgroup label={t('pdfNavLabel')}>
                    {media.pdfs.map((file) => (
                      <option key={file.id} value={file.id}>
                        {formatMediaNavDisplayName(file)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {media.videos.length > 0 && (
                  <optgroup label={t('videoNavLabel')}>
                    {media.videos.map((file) => (
                      <option key={file.id} value={file.id}>
                        {formatMediaNavDisplayName(file)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {media.audios.length > 0 && (
                  <optgroup label={t('audioNavLabel')}>
                    {media.audios.map((file) => (
                      <option key={file.id} value={file.id}>
                        {formatMediaNavDisplayName(file)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {media.images.length > 0 && (
                  <optgroup label={t('imageNavLabel')}>
                    {media.images.map((file) => (
                      <option key={file.id} value={file.id}>
                        {formatMediaNavDisplayName(file)}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            )}
            {entries.length === 1 && (
              <span
                className="min-w-0 truncate text-xs text-[var(--theme-text-tertiary)]"
                title={activeEntry ? formatMediaNavDisplayName(activeEntry.file) : undefined}
              >
                {activeEntry ? formatMediaNavDisplayName(activeEntry.file) : ''}
              </span>
            )}
          </div>

          <button
            type="button"
            ref={closeButtonRef}
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClose}
            className={`p-2 text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] rounded-lg transition-colors flex-shrink-0 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
            aria-label={t('close')}
            title={t('close')}
            data-testid="media-nav-panel-close"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-grow min-h-0">
          {activeEntry && isPdfActive ? (
            <LazyPdfViewer
              key={activeEntry.file.id}
              file={activeEntry.file}
              highlight={highlight}
              targetPage={targetPage}
              onTargetPageConsumed={consumeTargetPage}
              onCurrentPageChange={setPage}
              defaultShowSidebar={false}
              isCompact={true}
            />
          ) : activeEntry && activeEntry.kind === 'image' ? (
            <ImageViewer key={activeEntry.file.id} file={activeEntry.file} highlight={imageHighlight} />
          ) : activeEntry ? (
            <MediaNavView
              key={activeEntry.file.id}
              file={activeEntry.file}
              kind={activeEntry.kind === 'audio' ? 'audio' : 'video'}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center gap-3 p-8 text-center">
              <p className="text-sm text-[var(--theme-text-secondary)]">{t('mediaNavEmptyHint')}</p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export const MediaNavPanel = React.memo(MediaNavPanelComponent);
