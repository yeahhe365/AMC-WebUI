import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useWindowContext } from '@/contexts/WindowContext';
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
  const { document: targetDocument } = useWindowContext();
  const [preview, setPreview] = useState<ActivePreview | null>(null);
  const nextId = useRef(0);
  const captureReadingPosition = useRef<(() => CapturedReadingPosition | undefined) | null>(null);
  const isMediaPanelOpen = useMediaNavStore((state) => state.isOpen);
  const anotherPanelIsOpen = isMediaPanelOpen || isCodePanelOpen;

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
      {preview && preview.sessionId === sessionId && !anotherPanelIsOpen && (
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
