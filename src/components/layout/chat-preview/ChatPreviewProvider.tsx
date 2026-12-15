import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { useWindowContext } from '@/contexts/WindowContext';
import { HISTORY_SIDEBAR_DEFAULT_WIDTH_PX, HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX } from '@/constants/layout';
import { useUIStore } from '@/stores/uiStore';
import { useMediaNavStore } from '@/stores/mediaNavStore';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import { ChatPreviewContext, type CapturedReadingPosition, type ChatPreviewRequest } from './ChatPreviewContext';

const LazyChatPreview = lazyNamedComponent(() => import('./ChatPreview'), 'ChatPreview');

interface ChatPreviewProviderProps {
  children: ReactNode;
  sessionId: string | null;
  containerRef: RefObject<HTMLDivElement | null>;
  isCodePanelOpen: boolean;
  onCloseCodePanel: () => void;
}

interface ActivePreview {
  id: number;
  sessionId: string | null;
  request: ChatPreviewRequest;
  trigger: HTMLElement | null;
  openingReadingPosition?: CapturedReadingPosition;
}

export function ChatPreviewProvider({
  children,
  sessionId,
  containerRef,
  isCodePanelOpen,
  onCloseCodePanel,
}: ChatPreviewProviderProps) {
  const { document: targetDocument, window: targetWindow } = useWindowContext();
  const [preview, setPreview] = useState<ActivePreview | null>(null);
  const nextId = useRef(0);
  const captureReadingPosition = useRef<(() => CapturedReadingPosition | undefined) | null>(null);
  const isMediaPanelOpen = useMediaNavStore((state) => state.isOpen);
  const anotherPanelIsOpen = isMediaPanelOpen || isCodePanelOpen;
  const showingPreview = preview !== null && preview.sessionId === sessionId && !anotherPanelIsOpen;

  useLayoutEffect(() => {
    if (!showingPreview) return;
    let inNarrowDock = false;
    let autoCollapsed = false;
    const restore = () => {
      if (autoCollapsed) useUIStore.getState().syncHistorySidebarForViewport();
      autoCollapsed = false;
    };
    const fitPreview = () => {
      // Measure the expanded pane even when the sidebar is folded or animating.
      const pane = targetDocument.querySelector<HTMLElement>('[data-history-sidebar-expanded-pane]');
      const sidebarWidth = pane?.offsetWidth || HISTORY_SIDEBAR_DEFAULT_WIDTH_PX;
      const width = targetWindow.innerWidth;
      // The dock takes 46%. Leave about 510px for the conversation and toolbar.
      const narrow = width >= HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX && width - sidebarWidth < 944;
      if (narrow === inNarrowDock) return;
      inNarrowDock = narrow;
      if (!narrow) return restore();

      const ui = useUIStore.getState();
      if (ui.isHistorySidebarOpen) {
        autoCollapsed = true;
        ui.setIsHistorySidebarOpenTransient(false);
      }
    };
    fitPreview();
    if (typeof ResizeObserver === 'undefined') return restore;
    // Observe after the viewport change has restored the desktop/mobile preference.
    const observer = new ResizeObserver(fitPreview);
    observer.observe(targetDocument.documentElement);
    return () => {
      observer.disconnect();
      restore();
    };
  }, [showingPreview, targetDocument, targetWindow]);

  useEffect(() => {
    setPreview((current) => (current && current.sessionId === sessionId && !anotherPanelIsOpen ? current : null));
  }, [anotherPanelIsOpen, sessionId]);

  const open = useCallback(
    (request: ChatPreviewRequest, trigger?: HTMLElement) => {
      if (isCodePanelOpen) onCloseCodePanel();
      const mediaNav = useMediaNavStore.getState();
      if (mediaNav.isOpen) mediaNav.close();
      setPreview({
        id: ++nextId.current,
        sessionId,
        request,
        trigger: trigger ?? (targetDocument.activeElement as HTMLElement | null),
        openingReadingPosition: captureReadingPosition.current?.(),
      });
    },
    [isCodePanelOpen, onCloseCodePanel, sessionId, targetDocument],
  );

  const close = useCallback(() => setPreview(null), []);
  const controls = useMemo(() => ({ open, captureReadingPosition }), [open]);

  return (
    <ChatPreviewContext.Provider value={controls}>
      {children}
      {showingPreview && (
        <Suspense fallback={null}>
          <LazyChatPreview
            key={preview.id}
            request={preview.request}
            trigger={preview.trigger}
            containerRef={containerRef}
            openingReadingPosition={preview.openingReadingPosition}
            onClose={close}
          />
        </Suspense>
      )}
    </ChatPreviewContext.Provider>
  );
}
