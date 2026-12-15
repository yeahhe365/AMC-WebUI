import React, { useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, X, Sparkles } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { copyTextToClipboard } from '@/utils/clipboard';

export interface ImageVisualCropperProps {
  fileName: string;
  controlsHost?: HTMLElement | null;
  rotation?: number;
  onConfirmSelection: (box2d: [number, number, number, number]) => void;
  onCancel: () => void;
}

interface DragRect {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

/**
 * Visual Prompting Tool: Allows user to drag-select an area of an image,
 * view normalized coordinates, and insert an <image-locate> prompt directly into the chat composer.
 */
export const ImageVisualCropper: React.FC<ImageVisualCropperProps> = ({
  fileName,
  controlsHost,
  rotation = 0,
  onConfirmSelection,
  onCancel,
}) => {
  const { t } = useI18n();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragRect | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [confirmedBox, setConfirmedBox] = useState<[number, number, number, number] | null>(null);
  const [copied, setCopied] = useState(false);

  const getRelativeCoords = useCallback(
    (clientX: number, clientY: number) => {
      const surfaceElement = surfaceRef.current;
      if (!surfaceElement) return { x: 0, y: 0 };
      const rect = surfaceElement.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };

      // The rendered bounds include Panzoom's scale and the image's quarter turns.
      const quarterTurn = rotation % 180 !== 0;
      const unrotatedWidth = quarterTurn ? rect.height : rect.width;
      const unrotatedHeight = quarterTurn ? rect.width : rect.height;

      // Invariant center of rotation
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dx = clientX - centerX;
      const dy = clientY - centerY;

      // Rotate vector back by -rotation
      const normalizedRotation = ((rotation % 360) + 360) % 360;
      const rad = (-normalizedRotation * Math.PI) / 180;
      const localDx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const localDy = dx * Math.sin(rad) + dy * Math.cos(rad);

      // Map back to [0, unrotatedWidth] and [0, unrotatedHeight]
      const localX = Math.max(0, Math.min(unrotatedWidth, localDx + unrotatedWidth / 2));
      const localY = Math.max(0, Math.min(unrotatedHeight, localDy + unrotatedHeight / 2));

      return {
        x: (localX / unrotatedWidth) * 1000,
        y: (localY / unrotatedHeight) * 1000,
      };
    },
    [rotation],
  );

  const handleStart = (clientX: number, clientY: number, pointerId?: number, target?: HTMLElement) => {
    if (pointerId !== undefined && target?.setPointerCapture) {
      try {
        target.setPointerCapture(pointerId);
      } catch {
        // Safe fallback in test or unsupported env
      }
    }
    const coords = getRelativeCoords(clientX, clientY);
    setDragState({
      startX: coords.x,
      startY: coords.y,
      currentX: coords.x,
      currentY: coords.y,
    });
    setIsDragging(true);
    setConfirmedBox(null);
    setCopied(false);
  };

  const handleMove = (clientX: number, clientY: number) => {
    if (!isDragging || !dragState) return;
    const coords = getRelativeCoords(clientX, clientY);
    setDragState((prev) => (prev ? { ...prev, currentX: coords.x, currentY: coords.y } : null));
  };

  const handleEnd = (clientX: number, clientY: number, pointerId?: number, target?: HTMLElement) => {
    if (!isDragging || !dragState) return;
    if (pointerId !== undefined && target?.releasePointerCapture) {
      try {
        target.releasePointerCapture(pointerId);
      } catch {
        // Safe fallback
      }
    }
    setIsDragging(false);

    const coords = getRelativeCoords(clientX, clientY);
    const xmin = Math.round(Math.min(dragState.startX, coords.x));
    const xmax = Math.round(Math.max(dragState.startX, coords.x));
    const ymin = Math.round(Math.min(dragState.startY, coords.y));
    const ymax = Math.round(Math.max(dragState.startY, coords.y));

    // Threshold check (must be at least 15 units wide/high)
    if (xmax - xmin >= 15 && ymax - ymin >= 15) {
      setConfirmedBox([ymin, xmin, ymax, xmax]);
    } else {
      setDragState(null);
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    handleStart(event.clientX, event.clientY, event.pointerId, event.currentTarget);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    event.stopPropagation();
    handleMove(event.clientX, event.clientY);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    event.stopPropagation();
    handleEnd(event.clientX, event.clientY, event.pointerId, event.currentTarget);
  };

  const handlePointerCancel = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    event.stopPropagation();
    if (event.currentTarget?.releasePointerCapture) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Safe fallback
      }
    }
    setIsDragging(false);
    setDragState(null);
  };

  // Fallback handlers for legacy mouse events / testing
  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging || event.button !== 0) return;
    event.stopPropagation();
    handleStart(event.clientX, event.clientY);
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    event.stopPropagation();
    handleMove(event.clientX, event.clientY);
  };

  const handleMouseUp = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    event.stopPropagation();
    handleEnd(event.clientX, event.clientY);
  };

  // Compute bounding box percentage for rendering in local coordinates
  let boxStyle: React.CSSProperties | null = null;
  if (dragState) {
    const xmin = Math.min(dragState.startX, dragState.currentX);
    const xmax = Math.max(dragState.startX, dragState.currentX);
    const ymin = Math.min(dragState.startY, dragState.currentY);
    const ymax = Math.max(dragState.startY, dragState.currentY);

    boxStyle = {
      left: `${xmin / 10}%`,
      top: `${ymin / 10}%`,
      width: `${Math.max(0.5, (xmax - xmin) / 10)}%`,
      height: `${Math.max(0.5, (ymax - ymin) / 10)}%`,
    };
  }

  const handleCopyTag = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!confirmedBox) return;
    const tag = `<image-locate file="${fileName}" box="[${confirmedBox.join(',')}]">${t('imageLocatePromptQuery')}</image-locate>`;
    void copyTextToClipboard(tag);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInsert = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (confirmedBox) {
      onConfirmSelection(confirmedBox);
    }
  };

  const controls = (
    <div className="flex max-w-full items-center gap-1 rounded-xl border border-white/20 bg-zinc-950/90 p-1 text-xs text-white shadow-lg panzoom-exclude">
      {confirmedBox ? (
        <>
          <button
            type="button"
            data-testid="visual-crop-insert-btn"
            onClick={handleInsert}
            className="flex min-w-0 items-center gap-1.5 rounded-lg bg-red-600 px-2 py-2 font-semibold hover:bg-red-500 pointer-coarse:min-h-11"
            title={t('filePreviewInsertQuestion')}
          >
            <Sparkles size={14} className="shrink-0" />
            <span className="truncate">{t('filePreviewInsertQuestion')}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyTag}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-white/15 pointer-coarse:size-11"
            title={copied ? t('copied') : t('filePreviewCopyLocateTag')}
            aria-label={copied ? t('copied') : t('filePreviewCopyLocateTag')}
          >
            {copied ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
          </button>
        </>
      ) : (
        <span className="pl-2 leading-snug">{t('filePreviewVisualSelectHint')}</span>
      )}
      <button
        type="button"
        onClick={() => {
          if (!confirmedBox) return onCancel();
          setConfirmedBox(null);
          setDragState(null);
        }}
        className="flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-white/15 pointer-coarse:size-11"
        title={confirmedBox ? t('filePreviewReselect') : t('filePreviewVisualSelectExit')}
        aria-label={confirmedBox ? t('filePreviewReselect') : t('filePreviewVisualSelectExit')}
      >
        <X size={16} />
      </button>
    </div>
  );

  return (
    <>
      <div
        ref={surfaceRef}
        data-testid="visual-cropper-surface"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        className="absolute inset-0 z-30 cursor-crosshair select-none touch-none bg-black/30 panzoom-exclude"
      >
        {boxStyle && (
          <div
            data-testid="visual-crop-box"
            className="absolute border-2 border-red-500 bg-red-500/15 rounded shadow-[0_0_12px_rgba(239,68,68,0.5)] transition-none"
            style={boxStyle}
          >
            <div className="absolute -top-1 -left-1 w-2.5 h-2.5 border-t-2 border-l-2 border-white" />
            <div className="absolute -top-1 -right-1 w-2.5 h-2.5 border-t-2 border-r-2 border-white" />
            <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 border-b-2 border-l-2 border-white" />
            <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 border-b-2 border-r-2 border-white" />
          </div>
        )}
      </div>
      {controlsHost ? createPortal(controls, controlsHost) : controls}
    </>
  );
};
