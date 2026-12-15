import { logService } from '@/services/logService';
import React, { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react';
import { type UploadedFile } from '@/types';
import { ChevronLeft, ChevronRight, FileCode2 } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { Modal } from '@/components/shared/Modal';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { FilePreviewHeader, type FilePreviewHeaderHandle } from '@/components/shared/file-preview/FilePreviewHeader';
import { ToolbarButton } from '@/components/shared/file-preview/FloatingToolbar';
import { ImageViewer } from '@/components/shared/file-preview/ImageViewer';
import type { VideoPlayerHandle } from '@/components/shared/file-preview/VideoPlayer';
import type { AudioPreviewViewerRef } from '@/components/shared/file-preview/AudioPreviewViewer';
import { IconYoutube } from '@/components/icons';
import { copyFileToClipboard } from '@/utils/file/fileClipboard';
import { cleanupFilePreviewUrl, fileToBlobUrl } from '@/utils/file/filePreviewUrls';
import { extractDocxText, isDocxFile } from '@/utils/document/docxPreview';
import { useSettingsStore } from '@/stores/settingsStore';
import { isShortcutPressed } from '@/utils/platform/keyboardShortcuts';
import {
  getFileKindFlags,
  isArchiveFile,
  isMarkdownFile,
  isSpreadsheetFile,
  isTextFile,
} from '@/utils/file/fileTypeClassification';
import { toYoutubeEmbedUrl } from '@/utils/file/youtubeUrl';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import { isEditableElement } from '@/utils/chat-input/focus';
import { useWindowContext } from '@/contexts/WindowContext';
import { interpolate } from '@/i18n/interpolate';
import { VideoSubtitlesDrawer } from '@/components/shared/file-preview/video/VideoSubtitlesDrawer';
import { useFileSubtitles } from './useFileSubtitles';
import { ConfirmationModal } from './ConfirmationModal';

const TextFileViewer = lazyNamedComponent(
  () => import('@/components/shared/file-preview/TextFileViewer'),
  'TextFileViewer',
);
const DocxViewer = lazyNamedComponent(() => import('@/components/shared/file-preview/DocxViewer'), 'DocxViewer');
const SpreadsheetViewer = lazyNamedComponent(
  () => import('@/components/shared/file-preview/SpreadsheetViewer'),
  'SpreadsheetViewer',
);
const ZipViewer = lazyNamedComponent(() => import('@/components/shared/file-preview/ZipViewer'), 'ZipViewer');
const VideoPlayer = lazyNamedComponent(() => import('@/components/shared/file-preview/VideoPlayer'), 'VideoPlayer');
const AudioPreviewViewer = lazyNamedComponent(
  () => import('@/components/shared/file-preview/AudioPreviewViewer'),
  'AudioPreviewViewer',
);
const LazyPdfViewer = lazyNamedComponent(() => import('@/components/shared/file-preview/PdfViewerEntry'), 'PdfViewer');

function FilePreviewBody({ children, loadingLabel }: { children: React.ReactNode; loadingLabel: string }) {
  const { t } = useI18n();
  const statusClass = 'flex h-full w-full items-center justify-center text-white/70';
  return (
    <div className="flex-grow w-full min-h-0 overflow-hidden relative">
      <ErrorBoundary
        fallback={
          <div role="alert" className={statusClass}>
            {t('filePreviewFailedTextContent')}
          </div>
        }
      >
        <Suspense
          fallback={
            <div role="status" className={statusClass}>
              {loadingLabel}
            </div>
          }
        >
          {children}
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

interface FilePreviewModalProps {
  file: UploadedFile | null;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  onSaveText?: (fileId: string, content: string, newName: string) => void;
  initialEditMode?: boolean;
  onConvertToContext?: (contextFile: File) => void | Promise<void>;
  docked?: boolean;
  returnFocusRef?: RefObject<HTMLElement | null>;
  initialPdfPage?: number | null;
  onPdfPageChange?: (page: number) => void;
}

interface FilePreviewModalContentProps extends Omit<FilePreviewModalProps, 'file'> {
  file: UploadedFile;
}

const FilePreviewModalContent: React.FC<FilePreviewModalContentProps> = ({
  file,
  onClose,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  onSaveText,
  initialEditMode = false,
  onConvertToContext,
  docked = false,
  returnFocusRef,
  initialPdfPage,
  onPdfPageChange,
}) => {
  const { t } = useI18n();
  const { document: targetDocument, window: targetWindow } = useWindowContext();
  const titleId = useId();
  const appSettings = useSettingsStore((state) => state.appSettings);
  const currentThemeId = useSettingsStore((state) => state.currentTheme.id);
  const isDocxCandidate = isDocxFile(file);
  const [isEditing, setIsEditing] = useState(initialEditMode);
  // Switching between a dock and a dialog remounts the viewer. Restore the page once per mount.
  const [restorePdfPage, setRestorePdfPage] = useState(initialPdfPage);
  const [loadedText, setLoadedText] = useState<string>();
  const [textDraft, setTextDraft] = useState<string>();
  const [nameDraft, setNameDraft] = useState<string>();
  const [discardAction, setDiscardAction] = useState<'close' | 'exit-edit' | null>(null);
  const savedText = file.textContent ?? loadedText;
  const editedName = nameDraft ?? file.name;
  const isDirty =
    isEditing && (editedName !== file.name || (textDraft !== undefined && textDraft !== (savedText ?? '')));
  const canSaveText =
    savedText !== undefined || textDraft !== undefined || (!file.dataUrl && !(file.rawFile instanceof Blob));
  const [docxPreviewContent, setDocxPreviewContent] = useState<string | null>(file.textContent ?? null);
  const [docxPreviewError, setDocxPreviewError] = useState<string | null>(
    isDocxCandidate && file.textContent === undefined && !file.rawFile ? t('filePreviewWordUnavailable') : null,
  );
  const [docxViewMode, setDocxViewMode] = useState<'rich' | 'text'>('rich');
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [videoAspect, setVideoAspect] = useState<number | null>(null);
  const [areControlsVisible, setAreControlsVisible] = useState(true);
  const filePreviewHeaderRef = useRef<FilePreviewHeaderHandle>(null);
  const videoPlayerRef = useRef<VideoPlayerHandle>(null);
  const audioViewerRef = useRef<AudioPreviewViewerRef>(null);
  const modalShellRef = useRef<HTMLDivElement>(null);
  const previewFile = useMemo(
    () => (localPreviewUrl ? { ...file, dataUrl: localPreviewUrl } : file),
    [file, localPreviewUrl],
  );

  useEffect(() => {
    setVideoAspect(null);
    if (file.dataUrl || !(file.rawFile instanceof Blob)) {
      setLocalPreviewUrl(null);
      return;
    }

    const nextPreviewUrl = fileToBlobUrl(file.rawFile);
    setLocalPreviewUrl(nextPreviewUrl);

    return () => cleanupFilePreviewUrl({ dataUrl: nextPreviewUrl });
  }, [file]);

  const handleCopyShortcut = useCallback(async () => {
    if (!previewFile.dataUrl) return;
    try {
      await copyFileToClipboard(previewFile);
      filePreviewHeaderRef.current?.showCopyFeedback();
    } catch (copyError) {
      logService.error('Failed to copy content:', copyError);
    }
  }, [previewFile]);

  const { isImage, isPdf, isVideo, isYoutube, isAudio } = getFileKindFlags(file);
  const isMedia = isVideo || isAudio;

  const {
    subtitleCues,
    subtitleVttBlobUrl,
    isSubtitlesDrawerOpen,
    setIsSubtitlesDrawerOpen,
    mediaCurrentTime,
    setMediaCurrentTime,
    isFromCache,
    subtitleDisplayMode,
    isTranslatingSubtitles,
    handleSeekMedia,
    handleDisplayModeChange,
    handleExtractSubtitles,
    handleTranslateSubtitles,
    subtitleActions,
  } = useFileSubtitles({
    file,
    previewFile,
    isMedia,
    isVideo,
    isAudio,
    videoPlayerRef,
    audioViewerRef,
    appSettings,
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditing || event.defaultPrevented || event.isComposing) return;

      // When subtitle drawer is open, Esc closes the drawer first instead of exiting the entire modal
      if (event.key === 'Escape' && isSubtitlesDrawerOpen) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setIsSubtitlesDrawerOpen(false);
        return;
      }

      const activeElement = targetDocument.activeElement as HTMLElement | null;
      const dock = modalShellRef.current?.closest('[data-chat-preview]');
      if (docked && !dock?.contains(activeElement)) return;
      if (activeElement && isEditableElement(activeElement)) {
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key === 'c') {
        const selection = targetWindow.getSelection();
        const hasActiveSelection = !!selection && !selection.isCollapsed && selection.toString().length > 0;

        if (hasActiveSelection) {
          return;
        }

        event.preventDefault();
        void handleCopyShortcut();
        return;
      }

      const isUnmodifiedArrowKey =
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !event.ctrlKey && !event.metaKey && !event.altKey;
      if ((isPdf || isVideo) && isUnmodifiedArrowKey) {
        return;
      }

      if (isShortcutPressed(event, 'global.prevFile', appSettings) && hasPrev && onPrev) {
        event.preventDefault();
        onPrev();
      } else if (isShortcutPressed(event, 'global.nextFile', appSettings) && hasNext && onNext) {
        event.preventDefault();
        onNext();
      }
    };

    targetWindow.addEventListener('keydown', handleKeyDown, true);
    return () => targetWindow.removeEventListener('keydown', handleKeyDown, true);
  }, [
    appSettings,
    docked,
    handleCopyShortcut,
    hasNext,
    hasPrev,
    isEditing,
    isPdf,
    isSubtitlesDrawerOpen,
    isVideo,
    onNext,
    onPrev,
    setIsSubtitlesDrawerOpen,
    targetDocument,
    targetWindow,
  ]);

  const leaveEditMode = () => {
    setTextDraft(undefined);
    setNameDraft(undefined);
    setIsEditing(false);
  };

  const handleClose = () => {
    if (isDirty) setDiscardAction('close');
    else onClose();
  };

  const handleSave = () => {
    if (!onSaveText || !canSaveText) return;
    onSaveText(file.id, textDraft ?? savedText ?? '', editedName);
    leaveEditMode();
  };

  const handleToggleEdit = () => {
    if (!isEditing) setIsEditing(true);
    else if (isDirty) setDiscardAction('exit-edit');
    else leaveEditMode();
  };

  const isDocx = !isImage && !isPdf && !isVideo && !isYoutube && !isAudio && isDocxCandidate;
  const isSpreadsheet =
    !isImage && !isPdf && !isVideo && !isYoutube && !isAudio && (isSpreadsheetFile?.(file) ?? false);
  const isArchive = !isImage && !isPdf && !isVideo && !isYoutube && !isAudio && (isArchiveFile?.(file) ?? false);
  const isText =
    !isImage &&
    !isDocx &&
    !isSpreadsheet &&
    !isArchive &&
    !isPdf &&
    !isVideo &&
    !isYoutube &&
    !isAudio &&
    isTextFile(file);
  const isMarkdown = isText && isMarkdownFile(file);
  const youtubeEmbedUrl = isYoutube ? toYoutubeEmbedUrl(file.fileUri || file.name) : null;

  const showRichDocx = docxViewMode === 'rich' && file.rawFile && !isEditing;
  const needsDocxText = isDocx && !showRichDocx && docxPreviewContent === null && !docxPreviewError;
  useEffect(() => {
    if (!needsDocxText || !file.rawFile) return;
    let cancelled = false;
    void extractDocxText(file.rawFile)
      .then(({ text }) => {
        if (!cancelled) setDocxPreviewContent(text);
      })
      .catch(() => {
        if (!cancelled) setDocxPreviewError(t('filePreviewWordUnavailable'));
      });
    return () => {
      cancelled = true;
    };
  }, [file.rawFile, needsDocxText, t]);

  const canNavigate = !isEditing && Boolean((hasPrev && onPrev) || (hasNext && onNext));
  const isNavigationHidden = (isVideo && !areControlsVisible) || isSubtitlesDrawerOpen;
  const navButtonClass = `size-10 rounded-lg sm:pointer-fine:size-8 ${
    isNavigationHidden ? 'invisible opacity-0 pointer-events-none' : 'opacity-100'
  }`;

  const handleModalMouseMove = useCallback(() => {
    if (!areControlsVisible) {
      setAreControlsVisible(true);
    }
    videoPlayerRef.current?.wakeControls?.();
  }, [areControlsVisible]);

  const preview = (
    <>
      <div
        ref={modalShellRef}
        data-file-preview-shell=""
        tabIndex={-1}
        className="@container/file-preview relative flex h-full w-full flex-col outline-none"
        onMouseMove={handleModalMouseMove}
      >
        <h2 id={titleId} className="sr-only">
          {isImage ? interpolate(t('imageZoomTitle'), { filename: file.name }) : `${t('preview')} · ${file.name}`}
        </h2>

        <FilePreviewHeader
          ref={filePreviewHeaderRef}
          file={previewFile}
          onClose={handleClose}
          closeLabel={returnFocusRef ? t('close') : undefined}
          isEditable={isEditing}
          onToggleEdit={isText && onSaveText ? handleToggleEdit : undefined}
          onSave={handleSave}
          saveDisabled={!canSaveText}
          editedName={editedName}
          onNameChange={setNameDraft}
          extraActions={subtitleActions}
          navigation={
            canNavigate && (
              <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-white/10 bg-white/5 px-0.5">
                <ToolbarButton
                  type="button"
                  data-testid="file-preview-prev-btn"
                  className={navButtonClass}
                  onClick={onPrev}
                  disabled={!hasPrev || !onPrev || isNavigationHidden}
                  aria-label={t('filePreviewPrevious')}
                  title={t('filePreviewPrevious')}
                >
                  <ChevronLeft size={19} />
                </ToolbarButton>
                <ToolbarButton
                  type="button"
                  data-testid="file-preview-next-btn"
                  className={navButtonClass}
                  onClick={onNext}
                  disabled={!hasNext || !onNext || isNavigationHidden}
                  aria-label={t('filePreviewNext')}
                  title={t('filePreviewNext')}
                >
                  <ChevronRight size={19} />
                </ToolbarButton>
              </div>
            )
          }
          className={`transition-opacity duration-300 ${
            isVideo && !areControlsVisible ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        />

        <FilePreviewBody loadingLabel={isPdf ? t('filePreviewLoadingPdfViewer') : t('loading')}>
          {isImage ? (
            <ImageViewer file={previewFile} />
          ) : isDocx ? (
            showRichDocx ? (
              <div className="w-full h-full flex flex-col relative">
                <div className="flex-shrink-0 flex items-center justify-end px-4 py-2 border-b border-[var(--theme-border-secondary)]/50 bg-[var(--theme-bg-secondary)]/40 backdrop-blur-xs z-20">
                  <button
                    type="button"
                    onClick={() => setDocxViewMode('text')}
                    className="px-2.5 py-1 text-xs rounded-lg bg-[var(--theme-bg-secondary)] border border-[var(--theme-border-secondary)] text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] shadow-2xs transition-all font-medium cursor-pointer"
                  >
                    {t('filePreviewSwitchToPlainText')}
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <DocxViewer file={previewFile} />
                </div>
              </div>
            ) : needsDocxText ? (
              <div className="w-full h-full flex items-center justify-center text-white/70">
                {t('filePreviewLoadingWord')}
              </div>
            ) : docxPreviewError ? (
              <div className="w-full h-full flex items-center justify-center text-white/60 px-6 text-center">
                {docxPreviewError}
              </div>
            ) : (
              <div className="w-full h-full flex flex-col relative">
                {file.rawFile && !isEditing && (
                  <div className="flex-shrink-0 flex items-center justify-end px-4 py-2 border-b border-[var(--theme-border-secondary)]/50 bg-[var(--theme-bg-secondary)]/40 backdrop-blur-xs z-20">
                    <button
                      type="button"
                      onClick={() => setDocxViewMode('rich')}
                      className="px-2.5 py-1 text-xs rounded-lg bg-[var(--theme-bg-secondary)] border border-[var(--theme-border-secondary)] text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] shadow-2xs transition-all font-medium cursor-pointer"
                    >
                      {t('filePreviewSwitchToRichText')}
                    </button>
                  </div>
                )}
                <div className="flex-1 min-h-0 overflow-hidden">
                  <TextFileViewer
                    file={previewFile}
                    renderMode="plain"
                    themeId={currentThemeId}
                    isEditable={isEditing}
                    onChange={setTextDraft}
                    content={isEditing ? (textDraft ?? docxPreviewContent) : docxPreviewContent}
                  />
                </div>
              </div>
            )
          ) : isSpreadsheet ? (
            <SpreadsheetViewer file={previewFile} />
          ) : isArchive ? (
            <ZipViewer file={previewFile} onConvertToContext={onConvertToContext} />
          ) : isText ? (
            <TextFileViewer
              file={previewFile}
              renderMode={isMarkdown ? 'markdown' : 'plain'}
              themeId={currentThemeId}
              isEditable={isEditing}
              onChange={setTextDraft}
              onLoad={setLoadedText}
              content={isEditing ? (textDraft ?? savedText) : savedText}
            />
          ) : isPdf ? (
            <LazyPdfViewer
              file={previewFile}
              targetPage={restorePdfPage}
              onTargetPageConsumed={() => setRestorePdfPage(null)}
              onCurrentPageChange={restorePdfPage ? undefined : onPdfPageChange}
            />
          ) : isVideo ? (
            <div className="w-full h-full flex flex-row overflow-hidden relative">
              <div className="flex-1 min-w-0 h-full flex items-center justify-center p-2 sm:p-6 lg:p-8">
                {previewFile.dataUrl && (
                  <div
                    className="relative w-full max-w-7xl max-h-[88vh] rounded-2xl shadow-2xl overflow-hidden bg-black/95 ring-1 ring-white/15 flex items-center justify-center transition-all duration-300"
                    style={videoAspect ? { aspectRatio: `${videoAspect}` } : undefined}
                  >
                    <VideoPlayer
                      ref={videoPlayerRef}
                      src={previewFile.dataUrl}
                      subtitlesSrc={subtitleVttBlobUrl ?? undefined}
                      file={previewFile}
                      testId="file-preview-video"
                      showSegmentBar={false}
                      onControlsVisibilityChange={setAreControlsVisible}
                      onTimeUpdate={setMediaCurrentTime}
                      onLoadedMetadata={(event) => {
                        const videoElement = event.currentTarget;
                        if (videoElement.videoWidth && videoElement.videoHeight) {
                          setVideoAspect(videoElement.videoWidth / videoElement.videoHeight);
                        }
                      }}
                    />
                  </div>
                )}
              </div>
              {isSubtitlesDrawerOpen && (
                <VideoSubtitlesDrawer
                  cues={subtitleCues}
                  currentTime={mediaCurrentTime}
                  onSeek={handleSeekMedia}
                  onClose={() => setIsSubtitlesDrawerOpen(false)}
                  videoFileName={file.name}
                  onReExtract={handleExtractSubtitles}
                  isFromCache={isFromCache}
                  onTranslate={handleTranslateSubtitles}
                  isTranslating={isTranslatingSubtitles}
                  displayMode={subtitleDisplayMode}
                  onDisplayModeChange={handleDisplayModeChange}
                />
              )}
            </div>
          ) : isYoutube ? (
            <div className="w-full h-full flex items-center justify-center p-2 sm:p-6 lg:p-8">
              {youtubeEmbedUrl ? (
                <iframe
                  src={youtubeEmbedUrl}
                  title={t('filePreviewYoutubePlayer')}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full max-w-7xl max-h-[88vh] aspect-video rounded-2xl shadow-2xl ring-1 ring-white/15 bg-black"
                />
              ) : (
                <div className="text-center text-white/50">
                  <IconYoutube size={64} className="mx-auto mb-4 opacity-50" />
                  <p>{t('filePreviewInvalidYoutubeUrl')}</p>
                </div>
              )}
            </div>
          ) : isAudio ? (
            <div className="w-full h-full flex flex-row overflow-hidden relative">
              <div className="h-full min-w-0 flex-1">
                {previewFile.dataUrl ? (
                  <AudioPreviewViewer ref={audioViewerRef} file={previewFile} onTimeUpdate={setMediaCurrentTime} />
                ) : null}
              </div>
              {isSubtitlesDrawerOpen && (
                <VideoSubtitlesDrawer
                  cues={subtitleCues}
                  currentTime={mediaCurrentTime}
                  onSeek={handleSeekMedia}
                  onClose={() => setIsSubtitlesDrawerOpen(false)}
                  videoFileName={file.name}
                  onReExtract={handleExtractSubtitles}
                  isFromCache={isFromCache}
                  onTranslate={handleTranslateSubtitles}
                  isTranslating={isTranslatingSubtitles}
                  displayMode={subtitleDisplayMode}
                  onDisplayModeChange={handleDisplayModeChange}
                />
              )}
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/50 flex-col gap-2">
              <FileCode2 size={48} />
              <p>{t('filePreviewNotSupported')}</p>
            </div>
          )}
        </FilePreviewBody>
      </div>
      <ConfirmationModal
        isOpen={discardAction !== null}
        onClose={() => setDiscardAction(null)}
        onConfirm={() => {
          if (discardAction === 'close') onClose();
          else leaveEditMode();
        }}
        title={t('filePreviewDiscardTitle')}
        message={t('filePreviewDiscardMessage')}
        confirmLabel={t('filePreviewDiscardAction')}
        isDanger
      />
    </>
  );

  return docked ? (
    preview
  ) : (
    <Modal
      isOpen
      onClose={handleClose}
      noPadding
      backdropClassName="bg-black/90 backdrop-blur-2xl"
      contentClassName="w-full h-full"
      initialFocusRef={modalShellRef}
      returnFocusRef={returnFocusRef}
      ariaLabelledBy={titleId}
    >
      {preview}
    </Modal>
  );
};

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  file,
  onClose,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  onSaveText,
  initialEditMode = false,
  docked,
  returnFocusRef,
  initialPdfPage,
  onPdfPageChange,
  onConvertToContext,
}) => {
  if (!file) {
    return null;
  }

  return (
    <FilePreviewModalContent
      key={`${file.id}:${initialEditMode ? 'edit' : 'view'}`}
      file={file}
      onClose={onClose}
      onPrev={onPrev}
      onNext={onNext}
      hasPrev={hasPrev}
      hasNext={hasNext}
      onSaveText={onSaveText}
      initialEditMode={initialEditMode}
      onConvertToContext={onConvertToContext}
      docked={docked}
      returnFocusRef={returnFocusRef}
      initialPdfPage={initialPdfPage}
      onPdfPageChange={onPdfPageChange}
    />
  );
};
