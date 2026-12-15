import React, { Suspense, useRef, useState, useCallback } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Modal } from '@/components/shared/Modal';
import { useHtmlPreviewModal } from '@/hooks/ui/useHtmlPreviewModal';
import { HtmlPreviewHeader } from './html-preview/HtmlPreviewHeader';
import { HtmlPreviewContent } from './html-preview/HtmlPreviewContent';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { Copy, Check, AlertTriangle, X } from 'lucide-react';
import { interpolate } from '@/i18n/interpolate';
import type { LiveArtifactFollowupPayload } from '@/utils/live-ui/liveUiFollowup';
import { DEFAULT_HTML_PREVIEW_PRIVILEGE, type HtmlPreviewPrivilege } from '@/utils/html-preview/previewPrivilege';
import { copyTextToClipboard } from '@/utils/clipboard';

import { type ReadingFontFamily, type UploadedFile } from '@/types';

const LazyCodeEditor = lazyNamedComponent(() => import('@/components/shared/CodeEditor'), 'CodeEditor');

interface HtmlPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  htmlContent: string | null;
  initialTrueFullscreenRequest?: boolean;
  privilege?: HtmlPreviewPrivilege;
  themeId?: string;
  baseFontSize?: number;
  readingFontFamily?: ReadingFontFamily;
  onLiveArtifactFollowUp?: (payload: LiveArtifactFollowupPayload) => void;
  onImageClick?: (file: UploadedFile) => void;
}

export const HtmlPreviewModal: React.FC<HtmlPreviewModalProps> = ({
  isOpen,
  onClose,
  htmlContent,
  initialTrueFullscreenRequest,
  privilege = DEFAULT_HTML_PREVIEW_PRIVILEGE,
  themeId,
  baseFontSize,
  readingFontFamily,
  onLiveArtifactFollowUp,
  onImageClick,
}) => {
  const { t } = useI18n();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const {
    isTrueFullscreen,
    isDirectFullscreenLaunch,
    scale,
    isPreviewReady,
    contentHeight,
    isScreenshotting,
    viewMode,
    setViewMode,
    deviceMode,
    setDeviceMode,
    diagnostics,
    clearDiagnostics,
    handleZoomIn,
    handleZoomOut,
    handleDownload,
    handleScreenshot,
    handleRefresh,
    iframeRefreshKey,
    enterTrueFullscreen,
    exitTrueFullscreen,
    getPreviewTitle,
    MIN_ZOOM,
    MAX_ZOOM,
  } = useHtmlPreviewModal({
    isOpen,
    onClose,
    htmlContent,
    initialTrueFullscreenRequest,
    privilege,
    themeId,
    baseFontSize,
    readingFontFamily,
    iframeRef,
    onLiveArtifactFollowUp: privilege === 'sanitized' ? onLiveArtifactFollowUp : undefined,
    onImageClick,
  });

  const handleCopyCode = useCallback(async () => {
    if (!htmlContent) return;
    try {
      await copyTextToClipboard(htmlContent);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }, [htmlContent]);

  if (!htmlContent) {
    return null;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      closeOnEscape={!isTrueFullscreen}
      containFrameFocus={viewMode === 'preview'}
      noPadding
      ariaLabelledBy="html-preview-modal-title"
      backdropClassName={isDirectFullscreenLaunch ? 'opacity-0 pointer-events-none' : 'bg-black/80'}
      enterAnimationClassName={initialTrueFullscreenRequest ? '' : undefined}
      contentClassName="relative flex h-full w-full flex-col overflow-hidden bg-[var(--theme-bg-secondary)]"
    >
      <HtmlPreviewHeader
        title={getPreviewTitle()}
        privilege={privilege}
        scale={scale}
        isTrueFullscreen={isTrueFullscreen}
        isPreviewReady={isPreviewReady}
        isScreenshotting={isScreenshotting}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        deviceMode={deviceMode}
        onDeviceModeChange={setDeviceMode}
        diagnosticCount={diagnostics.length}
        onToggleDiagnostics={() => setIsDiagnosticsOpen((prev) => !prev)}
        isDiagnosticsOpen={isDiagnosticsOpen}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onRefresh={handleRefresh}
        onDownload={handleDownload}
        onScreenshot={handleScreenshot}
        onToggleFullscreen={isTrueFullscreen ? exitTrueFullscreen : enterTrueFullscreen}
        onClose={onClose}
      />

      {viewMode === 'code' ? (
        <div className="flex-grow relative flex flex-col min-h-0 bg-[var(--theme-bg-code-block)]">
          <div className="flex items-center justify-between px-4 py-2 bg-[var(--theme-bg-secondary)] border-b border-[var(--theme-border-secondary)] text-xs font-mono text-[var(--theme-text-secondary)] shrink-0">
            <span className="font-semibold uppercase tracking-wider text-micro text-[var(--theme-text-tertiary)]">
              HTML
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--theme-bg-tertiary)] hover:bg-[var(--theme-bg-accent)]/10 text-[var(--theme-text-primary)] transition-colors border border-[var(--theme-border-secondary)] font-sans text-xs font-medium cursor-pointer"
              title={t('htmlPreviewCopyCode')}
            >
              {copiedCode ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
              <span>{copiedCode ? t('htmlPreviewCopied') : t('htmlPreviewCopyCode')}</span>
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-auto">
            <ErrorBoundary fallback={<pre className="p-4 text-sm">{htmlContent}</pre>}>
              <Suspense
                fallback={
                  <div role="status" className="p-4 text-sm">
                    {t('loading')}
                  </div>
                }
              >
                <LazyCodeEditor value={htmlContent} onChange={() => {}} language="html" readOnly />
              </Suspense>
            </ErrorBoundary>
          </div>
        </div>
      ) : (
        <HtmlPreviewContent
          key={iframeRefreshKey}
          iframeRef={iframeRef}
          htmlContent={htmlContent}
          scale={scale}
          contentHeight={contentHeight}
          privilege={privilege}
          themeId={themeId}
          baseFontSize={baseFontSize}
          readingFontFamily={readingFontFamily}
          deviceMode={deviceMode}
        />
      )}

      {isDiagnosticsOpen && diagnostics.length > 0 && viewMode === 'preview' && (
        <div className="absolute bottom-4 right-4 z-40 w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-amber-500/30 bg-neutral-900/95 text-neutral-100 shadow-2xl backdrop-blur-md overflow-hidden flex flex-col text-xs font-mono animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-center justify-between px-3 py-2 bg-amber-950/40 border-b border-amber-500/20">
            <div className="flex items-center gap-1.5 font-sans font-semibold text-amber-400">
              <AlertTriangle size={14} />
              <span>{interpolate(t('htmlPreviewRuntimeErrors'), { count: String(diagnostics.length) })}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={clearDiagnostics}
                className="px-2 py-0.5 rounded text-micro bg-white/10 hover:bg-white/20 text-neutral-300 transition-colors"
              >
                {t('clear')}
              </button>
              <button
                type="button"
                onClick={() => setIsDiagnosticsOpen(false)}
                aria-label={t('htmlPreviewClose')}
                className="p-1 rounded text-neutral-400 hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            </div>
          </div>
          <div className="p-3 max-h-60 overflow-y-auto custom-scrollbar flex flex-col gap-2">
            {diagnostics.map((diagnostic, index) => (
              <div key={index} className="p-2 rounded bg-white/5 border border-white/5 text-micro leading-relaxed">
                <div className="text-rose-400 font-bold">{diagnostic.message || diagnostic.type}</div>
                {diagnostic.blockedURI && (
                  <div className="text-neutral-400 truncate mt-0.5 font-mono">Blocked: {diagnostic.blockedURI}</div>
                )}
                {diagnostic.source && (
                  <div className="text-neutral-400 truncate mt-0.5">
                    {diagnostic.source}
                    {diagnostic.line !== undefined ? `:${diagnostic.line}` : ''}
                    {diagnostic.column !== undefined ? `:${diagnostic.column}` : ''}
                  </div>
                )}
                {diagnostic.url && <div className="text-neutral-400 truncate mt-0.5">URL: {diagnostic.url}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
};
