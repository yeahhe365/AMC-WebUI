import React, { useState, useEffect, useRef } from 'react';
import { deferToNextTick } from '@/utils/deferToNextTick';
import { type UploadedFile } from '@/types';
import { Ban, Trash2, Loader2, CheckCircle, Copy, Scissors, SlidersHorizontal, FileText, Ellipsis } from 'lucide-react';
import { CATEGORY_STYLES, getResolutionColor } from '@/utils/file/fileDisplayStyles';
import { copyTextToClipboard } from '@/utils/clipboard';
import { toastError, toastSuccess } from '@/stores/toastStore';
import { formatFileSize } from '@/utils/file/fileSize';
import { formatDisplayFileName } from '@/utils/file/fileName';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/shared/DropdownMenu';
import { FileNameLabel } from '@/components/shared/FileNameLabel';
import { isTextFile } from '@/utils/file/fileTypeClassification';
import { getFileCardMeta } from '@/components/shared/file-preview/fileCardMeta';
import { useI18n } from '@/contexts/I18nContext';
import { FileThumbnail } from './FileThumbnail';
import { interpolate } from '@/i18n/interpolate';

interface SelectedFileDisplayProps {
  file: UploadedFile;
  onRemove: (fileId: string) => void;
  onCancelUpload: (fileId: string) => void;
  onConfigure?: (file: UploadedFile) => void;
  onMoveTextToInput?: (file: UploadedFile) => Promise<void>;
  onPreview?: (file: UploadedFile) => void;
  isGemini3?: boolean;
}

const NEWLY_ACTIVE_FEEDBACK_MS = 800;

const ACTION_BUTTON_CLASS =
  'flex h-[30px] w-[30px] pointer-coarse:size-11 items-center justify-center rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/90 text-[var(--theme-text-secondary)] shadow-sm transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)]';
const FILE_PREVIEW_BOX_CLASS =
  'file-preview-box relative w-full [@media(max-height:480px)]:size-11 [@media(max-height:480px)]:shrink-0 aspect-square rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-tertiary)]/30 flex items-center justify-center transition-colors group-hover:border-[var(--theme-border-focus)]/50';

export const SelectedFileDisplay: React.FC<SelectedFileDisplayProps> = ({
  file,
  onRemove,
  onCancelUpload,
  onConfigure,
  onMoveTextToInput,
  onPreview,
  isGemini3,
}) => {
  const { t } = useI18n();
  const [isNewlyActive, setIsNewlyActive] = useState(false);
  const prevUploadState = useRef(file.uploadState);

  useEffect(() => {
    const wasPreviouslyActive = prevUploadState.current === 'active';
    prevUploadState.current = file.uploadState;

    if (wasPreviouslyActive || file.uploadState !== 'active') {
      return undefined;
    }

    const showTimer = deferToNextTick(() => setIsNewlyActive(true));
    const hideTimer = window.setTimeout(() => setIsNewlyActive(false), NEWLY_ACTIVE_FEEDBACK_MS);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [file.uploadState]);

  const handleCopyId = async () => {
    if (!file.fileApiName) return;
    if (await copyTextToClipboard(file.fileApiName)) toastSuccess(t('selectedFileIdCopied'));
    else toastError(t('filePreviewCopyFailed'));
  };

  const isUploading = file.uploadState === 'uploading';
  const isProcessing = file.uploadState === 'processing_api' || file.isProcessing;
  const isFailed = file.uploadState === 'failed' || !!file.error;
  const isCancelled = file.uploadState === 'cancelled';
  const uploadPercent = Math.max(0, Math.min(100, Math.round(file.progress ?? 0)));
  const canMoveTextToInput =
    !!onMoveTextToInput &&
    isTextFile(file) &&
    file.uploadState === 'active' &&
    !isProcessing &&
    !isFailed &&
    !isCancelled;

  const isCancellable = isUploading || (isProcessing && file.uploadState !== 'processing_api');
  const { category, isActive, isText, canConfigure, ConfigIcon } = getFileCardMeta(file, {
    isGemini3,
    includeTextEditing: true,
    requireActiveForConfigure: true,
    canConfigure: !!onConfigure,
  });
  const { Icon, colorClass, bgClass } = CATEGORY_STYLES[category] || CATEGORY_STYLES['text'];

  const ErrorIcon = CATEGORY_STYLES['error'].Icon;
  const canCopyFileId = Boolean(file.fileApiName && isActive && !file.error);
  const configureButtonColorClass = file.mediaResolution ? getResolutionColor(file.mediaResolution) : '';
  const canPreview = isActive && Boolean(onPreview);
  const PreviewElement = canPreview ? 'button' : 'div';

  return (
    <div
      className={`group relative flex [@media(max-height:480px)]:items-center flex-shrink-0 items-start gap-1.5 ${isNewlyActive ? 'newly-active-file-animate' : ''} select-none`}
    >
      <div className="w-24 min-w-0 [@media(max-height:480px)]:flex [@media(max-height:480px)]:w-44 [@media(max-height:480px)]:items-center [@media(max-height:480px)]:gap-2">
        <PreviewElement
          type={canPreview ? 'button' : undefined}
          aria-label={canPreview ? `${t('preview')} · ${file.name}` : undefined}
          onClick={
            canPreview
              ? (event) => {
                  event.currentTarget.focus({ preventScroll: true });
                  onPreview?.(file);
                }
              : undefined
          }
          className={`${FILE_PREVIEW_BOX_CLASS} ${canPreview ? 'cursor-pointer hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]' : ''}`}
        >
          <div
            className={`absolute inset-0 overflow-hidden rounded-xl flex items-center justify-center p-2 transition-all duration-300 ${isUploading || isProcessing ? 'opacity-30 blur-[1px] scale-95' : 'opacity-100'}`}
          >
            <FileThumbnail file={file} Icon={Icon} colorClass={colorClass} bgClass={bgClass} />
          </div>

          {(isUploading || isProcessing) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center z-20">
              <div className="flex flex-col items-center gap-1">
                <Loader2 size={20} className="animate-spin text-[var(--theme-text-link)]" />
              </div>
            </div>
          )}

          {(isUploading || file.uploadState === 'processing_api') && (
            <div className="absolute inset-x-2 bottom-2 z-20">
              <div className="h-1.5 overflow-hidden rounded-full bg-black/25">
                {file.uploadState === 'processing_api' ? (
                  <div className="h-full w-full rounded-full bg-[var(--theme-text-link)]/75 animate-pulse" />
                ) : (
                  <div
                    className="h-full rounded-full bg-[var(--theme-text-link)] transition-[width] duration-300"
                    style={{ width: `${uploadPercent}%` }}
                  />
                )}
              </div>
            </div>
          )}

          {isFailed && !isCancelled && (
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-[var(--theme-bg-danger)]/10 backdrop-blur-[1px] z-20">
              <ErrorIcon size={20} className="text-[var(--theme-text-danger)] mb-1" />
            </div>
          )}

          {isNewlyActive && (
            <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-[var(--theme-bg-success)]/20 backdrop-blur-[1px] animate-pulse z-20">
              <CheckCircle size={24} className="text-[var(--theme-text-success)] drop-shadow-md" />
            </div>
          )}
        </PreviewElement>

        <div className="mt-1.5 px-0.5 text-left w-full min-h-[3rem] [@media(max-height:480px)]:min-w-0 [@media(max-height:480px)]:mt-0 [@media(max-height:480px)]:min-h-0 flex flex-col justify-start">
          <FileNameLabel
            name={formatDisplayFileName(file.name)}
            title={file.name}
            className="text-xs font-medium leading-tight text-[var(--theme-text-primary)]"
          />
          <p
            className={`text-xs truncate leading-tight mt-0.5 flex items-center gap-1 ${isFailed ? 'text-[var(--theme-text-danger)] font-medium' : 'text-[var(--theme-text-tertiary)]'}`}
            title={isFailed ? file.error : undefined}
          >
            {file.videoMetadata ? (
              <span title={t('fileBadgeVideoMetadata')}>
                <Scissors size={10} className="text-[var(--theme-text-link)]" />
              </span>
            ) : null}
            {file.mediaResolution && (
              <span title={t('fileBadgeMediaResolution')}>
                <SlidersHorizontal size={10} className="text-[var(--theme-text-link)]" />
              </span>
            )}
            {isFailed
              ? file.error || t('selectedFileErrorFallback')
              : isUploading
                ? interpolate(t('selectedFileUploading'), { percent: String(uploadPercent) })
                : isProcessing
                  ? t('selectedFileProcessingGemini')
                  : isCancelled
                    ? t('selectedFileCancelled')
                    : formatFileSize(file.size)}
          </p>
          {isUploading && file.uploadSpeed && (
            <p className="text-xs truncate leading-tight mt-0.5 text-[var(--theme-text-link)]">{file.uploadSpeed}</p>
          )}
        </div>
      </div>

      <div
        data-file-action-rail="true"
        className="relative z-30 flex flex-shrink-0 flex-col items-center gap-1 pt-0.5 [@media(max-height:480px)]:flex-row"
        onClick={(event) => event.stopPropagation()}
      >
        {canConfigure && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              if (onConfigure) {
                onConfigure(file);
              }
            }}
            title={isText ? t('selectedFileEditFile') : t('selectedFileConfigureFile')}
            aria-label={isText ? t('selectedFileEditFile') : t('selectedFileConfigureFile')}
            className={`${ACTION_BUTTON_CLASS} ${configureButtonColorClass}`}
          >
            <ConfigIcon size={14} strokeWidth={2} />
          </button>
        )}

        {canMoveTextToInput && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void onMoveTextToInput?.(file);
            }}
            title={t('selectedFileMoveTextToInput')}
            aria-label={t('selectedFileMoveTextToInput')}
            className={ACTION_BUTTON_CLASS}
          >
            <FileText size={14} strokeWidth={2} />
          </button>
        )}

        {canCopyFileId && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              title={t('selectedFileMoreActions')}
              aria-label={t('selectedFileMoreActions')}
              className={`${ACTION_BUTTON_CLASS} data-[state=open]:bg-[var(--theme-bg-tertiary)]`}
            >
              <Ellipsis size={15} strokeWidth={2} />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end">
              <DropdownMenuItem onSelect={handleCopyId} className="pointer-coarse:min-h-11">
                <Copy size={14} />
                <span>{t('selectedFileCopyFileId')}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <div className="mt-auto">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              if (isCancellable) {
                onCancelUpload(file.id);
              } else {
                onRemove(file.id);
              }
            }}
            className={`${ACTION_BUTTON_CLASS} hover:text-[var(--theme-text-danger)]`}
            title={isCancellable ? t('selectedFileCancelUpload') : t('selectedFileRemoveFile')}
            aria-label={isCancellable ? t('selectedFileCancelUpload') : t('selectedFileRemoveFile')}
          >
            {isCancellable ? <Ban size={15} /> : <Trash2 size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
};
