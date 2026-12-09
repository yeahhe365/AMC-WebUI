import React, { type RefObject } from 'react';
import { Loader2, AlertTriangle, Download, Maximize, Code, Copy, Check, Sidebar } from 'lucide-react';
import { type UploadedFile } from '@/types';
import { useCopyToClipboard } from '@/hooks/ui/useCopyToClipboard';
import { MESSAGE_BLOCK_BUTTON_CLASS } from '@/constants/buttonClasses';
import { useI18n } from '@/contexts/I18nContext';
import { isDarkThemeId } from '@/utils/theme/themeMode';

interface DiagramWrapperProps {
  title: string;
  code: string;
  error: string;
  isRendering: boolean;
  isDownloading: boolean;
  diagramFile: UploadedFile | null;
  showSource: boolean;
  setShowSource: (show: boolean) => void;
  onImageClick: (file: UploadedFile) => void;
  onDownloadJpg: () => void;
  onOpenSidePanel: () => void;
  themeId: string;
  children: React.ReactNode;
  extraActions?: React.ReactNode;
  containerRef?: RefObject<HTMLDivElement | null>;
}

export const DiagramWrapper: React.FC<DiagramWrapperProps> = ({
  title,
  code,
  error,
  isRendering,
  isDownloading,
  diagramFile,
  showSource,
  setShowSource,
  onImageClick,
  onDownloadJpg,
  onOpenSidePanel,
  themeId,
  children,
  extraActions,
  containerRef,
}) => {
  const { t } = useI18n();
  const { isCopied, copyToClipboard } = useCopyToClipboard();

  const handleCopyCode = () => copyToClipboard(code);

  const containerClasses =
    'p-2 sm:p-4 overflow-auto custom-scrollbar flex items-center justify-center min-h-[100px] sm:min-h-[150px] transition-colors duration-300';
  const headerButtonClass = `${MESSAGE_BLOCK_BUTTON_CLASS} !min-h-10 !min-w-10 !rounded-md !p-0 !opacity-90 hover:!opacity-100 hover:bg-[var(--theme-bg-tertiary)]/40`;
  const bgClass = isDarkThemeId(themeId) ? 'bg-[var(--theme-bg-secondary)]' : 'bg-white';

  if (isRendering) {
    return (
      <div className={`${containerClasses} bg-[var(--theme-bg-tertiary)] my-2`} data-diagram-rendering="true">
        <Loader2 size={24} className="animate-spin text-[var(--theme-text-link)]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-2">
        <div className={`${containerClasses} bg-red-900/20 mb-2 !p-4`}>
          <div className="text-center text-red-400">
            <AlertTriangle className="mx-auto mb-2" />
            <strong className="font-semibold">
              {title} {t('diagramErrorSuffix')}
            </strong>
            <pre className="mt-1 text-xs text-left whitespace-pre-wrap">{error}</pre>
          </div>
        </div>
        <div className="relative rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-code-block)] p-4 overflow-auto">
          <pre className="text-xs font-mono text-[var(--theme-text-secondary)]">{code}</pre>
        </div>
      </div>
    );
  }

  return (
    <div className="relative group my-3 rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-code-block)] shadow-sm">
      <div className="flex items-center justify-between gap-2 rounded-t-lg border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-code-block-header)] px-3 py-0 transition-all">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--theme-text-tertiary)] px-1">
          {title}
        </span>
        <div className="flex flex-shrink-0 items-center gap-0.5">
          <button
            onClick={() => setShowSource(!showSource)}
            className={headerButtonClass}
            title={showSource ? t('diagramHideSource') : t('diagramShowSource')}
          >
            <Code size={16} />
          </button>
          {extraActions}
          <button onClick={onOpenSidePanel} className={headerButtonClass} title={t('diagramOpenSidePanel')}>
            <Sidebar size={16} />
          </button>
          {diagramFile && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onImageClick(diagramFile);
                }}
                className={headerButtonClass}
                title={t('diagramZoom')}
              >
                <Maximize size={16} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDownloadJpg();
                }}
                disabled={isDownloading}
                className={headerButtonClass}
                title={t('diagramDownloadJpg')}
              >
                {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              </button>
            </>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className={`${containerClasses} ${bgClass} ${diagramFile ? 'cursor-pointer' : ''} ${showSource ? '' : 'rounded-b-lg'} !my-0`}
        onClick={() => diagramFile && onImageClick(diagramFile)}
      >
        {children}
      </div>

      {showSource && (
        <div className="relative border-t border-[var(--theme-border-secondary)] bg-[var(--theme-bg-code-block)] overflow-hidden rounded-b-lg">
          <div className="absolute top-2 right-2 z-10">
            <button onClick={handleCopyCode} className={headerButtonClass} title={t('diagramCopyCode')}>
              {isCopied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono !text-[var(--theme-text-primary)] !bg-[var(--theme-bg-code-block)] overflow-auto max-h-[300px] custom-scrollbar outline-none">
            {code}
          </pre>
        </div>
      )}
    </div>
  );
};
