import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCw, PanelLeft } from 'lucide-react';
import { ToolbarButton, ToolbarDivider } from '@/components/shared/file-preview/FloatingToolbar';
import { Tooltip } from '@/components/shared/Tooltip';
import { useI18n } from '@/contexts/I18nContext';

const toolbarButtonClass = 'size-9 shrink-0';

interface PdfToolbarProps {
  currentPage: number;
  numPages: number | null;
  scale: number;
  showSidebar: boolean;
  onPageInputCommit: (value: string) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRotate: () => void;
  onToggleSidebar: () => void;
  isFitToWidth?: boolean;
  onFitToWidth?: () => void;
}

export const PdfToolbar: React.FC<PdfToolbarProps> = ({
  currentPage,
  numPages,
  scale,
  showSidebar,
  onPageInputCommit,
  onPrevPage,
  onNextPage,
  onZoomIn,
  onZoomOut,
  onRotate,
  onToggleSidebar,
  isFitToWidth,
  onFitToWidth,
}) => {
  const { t } = useI18n();
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [pageInputDraft, setPageInputDraft] = useState(String(currentPage));
  const [isEditingPageInput, setIsEditingPageInput] = useState(false);

  const pageInput = isEditingPageInput ? pageInputDraft : String(currentPage);

  const handlePageInputChange = (value: string) => {
    if (!isEditingPageInput) {
      setIsEditingPageInput(true);
    }
    setPageInputDraft(value);
  };

  const handlePageInputFocus = () => {
    setIsEditingPageInput(true);
    setPageInputDraft(String(currentPage));
  };

  const commitPageInput = () => {
    onPageInputCommit(pageInputDraft);
    setIsEditingPageInput(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      // Blur commits the draft. Keep focus in the viewer for subsequent shortcuts.
      toolbarRef.current?.focus({ preventScroll: true });
    }
  };

  if (!numPages || numPages <= 0) return null;

  return (
    <div
      ref={toolbarRef}
      tabIndex={-1}
      data-pdf-toolbar=""
      className="z-30 flex w-full shrink-0 flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-white/10 bg-[var(--theme-media-bg)] px-2 py-1.5 select-none sm:gap-x-4"
    >
      <div className="flex items-center gap-0.5 sm:gap-1">
        <Tooltip text={`${t('pdfToggleThumbnails')} (T)`} asChild>
          <ToolbarButton
            onClick={onToggleSidebar}
            aria-expanded={showSidebar}
            active={showSidebar}
            title={t('pdfToggleThumbnails')}
            className={toolbarButtonClass}
          >
            <PanelLeft size={18} />
          </ToolbarButton>
        </Tooltip>
        <ToolbarDivider />

        <Tooltip text={`${t('pdfPreviousPage')} (← / K)`} asChild>
          <ToolbarButton
            onClick={onPrevPage}
            disabled={currentPage <= 1}
            title={t('pdfPreviousPage')}
            className={toolbarButtonClass}
          >
            <ChevronLeft size={18} />
          </ToolbarButton>
        </Tooltip>

        <div className="flex items-center bg-white/10 border border-white/15 rounded-md px-2 py-0.5 text-xs font-mono text-white/90">
          <input
            type="text"
            inputMode="numeric"
            value={pageInput}
            onChange={(event) => handlePageInputChange(event.target.value)}
            onFocus={handlePageInputFocus}
            onKeyDown={handleKeyDown}
            onBlur={commitPageInput}
            className="w-7 bg-transparent text-center font-mono text-xs text-white focus:bg-white/15 focus:outline-none rounded px-0.5 py-0.5 leading-none transition-colors"
            aria-label={t('pdfPageNumberAria')}
          />
          <span className="text-white/50 select-none whitespace-nowrap leading-none pl-0.5">/ {numPages}</span>
        </div>

        <Tooltip text={`${t('pdfNextPage')} (→ / J)`} asChild>
          <ToolbarButton
            onClick={onNextPage}
            disabled={currentPage >= numPages}
            title={t('pdfNextPage')}
            className={toolbarButtonClass}
          >
            <ChevronRight size={18} />
          </ToolbarButton>
        </Tooltip>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1">
        <Tooltip text={`${t('filePreviewZoomOut')} (-)`} asChild>
          <ToolbarButton
            onClick={onZoomOut}
            disabled={scale <= 0.4}
            title={t('filePreviewZoomOut')}
            className={toolbarButtonClass}
          >
            <ZoomOut size={18} />
          </ToolbarButton>
        </Tooltip>
        <Tooltip text={`${isFitToWidth ? t('filePreviewResetView') : t('pdfFitWidth')} (W)`} asChild>
          <button
            type="button"
            onClick={onFitToWidth}
            title={isFitToWidth ? t('filePreviewResetView') : t('pdfFitWidth')}
            aria-label={isFitToWidth ? t('filePreviewResetView') : t('pdfFitWidth')}
            className={`min-w-[48px] text-center px-1.5 py-0.5 rounded font-mono text-xs transition-colors cursor-pointer select-none ${
              isFitToWidth
                ? 'text-sky-400 font-semibold bg-sky-500/15 border border-sky-500/30'
                : 'text-white/90 hover:text-white hover:bg-white/10'
            }`}
          >
            {Math.round(scale * 100)}%
          </button>
        </Tooltip>
        <Tooltip text={`${t('filePreviewZoomIn')} (+)`} asChild>
          <ToolbarButton
            onClick={onZoomIn}
            disabled={scale >= 3.0}
            title={t('filePreviewZoomIn')}
            className={toolbarButtonClass}
          >
            <ZoomIn size={18} />
          </ToolbarButton>
        </Tooltip>
        <ToolbarDivider />
        <Tooltip text={`${t('pdfRotate')} (R)`} asChild>
          <ToolbarButton onClick={onRotate} title={t('pdfRotate')} className={toolbarButtonClass}>
            <RotateCw size={18} />
          </ToolbarButton>
        </Tooltip>
      </div>
    </div>
  );
};
