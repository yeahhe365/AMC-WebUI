import React from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { AskPanelDockSide } from '@/utils/text-selection/askPanelDocking';
import { PANEL_Z_INDEX, type Viewport } from './useAskPanelFloating';

const DOCK_HANDLE_HEIGHT = 56;
const DOCK_HANDLE_WIDTH = 22;

export interface AskPanelDockHandleProps {
  docked: AskPanelDockSide;
  panelCenterY: number;
  viewport: Viewport;
  targetDocument: Document;
  isLoading: boolean;
  error: string | null;
  expandFromDock: (focusTextarea?: boolean) => void;
  onClose: () => void;
  t: (key: string) => string;
}

export const AskPanelDockHandle: React.FC<AskPanelDockHandleProps> = ({
  docked,
  panelCenterY,
  viewport,
  targetDocument,
  isLoading,
  error,
  expandFromDock,
  onClose,
  t,
}) => {
  const width = Math.min(DOCK_HANDLE_WIDTH, viewport.width);
  const height = Math.min(DOCK_HANDLE_HEIGHT, viewport.height);
  const top = Math.max(viewport.top, Math.min(panelCenterY - height / 2, viewport.top + viewport.height - height));
  const isRight = docked === 'right';

  return createPortal(
    <button
      type="button"
      className={`fixed ${PANEL_Z_INDEX} flex items-center justify-center border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-secondary)] shadow-[0_6px_20px_rgba(0,0,0,0.18)] backdrop-blur-xl transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)]`}
      style={{
        top,
        width,
        height,
        left: isRight ? viewport.left + viewport.width - width : viewport.left,
        borderRadius: isRight ? '10px 0 0 10px' : '0 10px 10px 0',
      }}
      onMouseEnter={() => expandFromDock()}
      onFocus={() => expandFromDock(true)}
      onClick={() => expandFromDock(true)}
      onContextMenu={(event) => {
        event.preventDefault();
        onClose();
      }}
      aria-label={t('ask')}
      title={t('askDockHandleHint')}
    >
      {/* 常显品牌色条：贴边收起后把手要有足够的视觉存在感，避免找不到面板 */}
      <span
        aria-hidden
        className={`absolute top-2.5 bottom-2.5 w-[3px] rounded-full bg-[var(--theme-text-link)] opacity-80 ${
          isRight ? 'right-1' : 'left-1'
        }`}
      />
      {isRight ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
      {(isLoading || error) && (
        <span
          aria-hidden
          className={`absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full ${
            error ? 'bg-[var(--theme-text-danger)]' : 'animate-pulse bg-[var(--theme-text-link)]'
          }`}
        />
      )}
    </button>,
    targetDocument.body,
  );
};
