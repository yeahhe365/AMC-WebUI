import React, { useState } from 'react';
import { Modal } from '@/components/shared/Modal';
import { type AttachmentConfiguration, MediaResolution, type UploadedFile, type VideoMetadata } from '@/types';
import { FileConfigHeader } from './file-config/FileConfigHeader';
import { ResolutionConfig } from './file-config/ResolutionConfig';
import { VideoConfig } from './file-config/VideoConfig';
import { FileConfigFooter } from './file-config/FileConfigFooter';
import { getGeminiDocumentKind } from '@/utils/file/geminiDocumentTypes';
import { getFileKindFlags } from '@/utils/file/fileTypeClassification';
import { interpolate } from '@/i18n/interpolate';
import { useI18n } from '@/contexts/I18nContext';

interface FileConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: UploadedFile | null;
  onSave: (fileId: string, updates: AttachmentConfiguration) => void;
  isGemini3: boolean;
  /** Global input detail level; labels the "follow global" option in the per-file select. */
  globalMediaResolution?: MediaResolution;
}

interface FileConfigurationDraft {
  startOffset: string;
  endOffset: string;
  fps: string;
  startPage: string;
  endPage: string;
  sheetIndex: string;
  visibleCells: string;
  mediaResolution: MediaResolution | '';
}

const buildDraft = (file: UploadedFile): FileConfigurationDraft => ({
  startOffset: file.videoMetadata?.startOffset || '',
  endOffset: file.videoMetadata?.endOffset || '',
  startPage: String(file.documentSlice?.startPage ?? ''),
  endPage: String(file.documentSlice?.endPage ?? ''),
  sheetIndex: String(file.documentSlice?.sheetIndex ?? ''),
  visibleCells: file.documentSlice?.visibleCells ?? '',
  fps: file.videoMetadata?.fps ? String(file.videoMetadata.fps) : '',
  mediaResolution: file.mediaResolution || '',
});

/** Matches protobuf Duration strings ending in 's', e.g. `12s` or `12.5s`. */
const SECONDS_DURATION_PATTERN = /^\d+(?:\.\d{1,9})?s$/;
/** Matches bare numeric seconds entered by the user without the 's' unit. */
const SECONDS_INPUT_PATTERN = /^\d+(?:\.\d{1,9})?$/;
/** Matches the seconds component of timestamp strings (e.g. `45` or `45.25` in `01:45.25`). */
const TIMESTAMP_SECONDS_PATTERN = /^(\d+)(\.\d{1,9})?$/;

const normalizeTimestampOffset = (value: string): string | undefined => {
  const segments = value.split(':');
  if (segments.length !== 2 && segments.length !== 3) {
    return undefined;
  }

  const secondsMatch = segments[segments.length - 1].match(TIMESTAMP_SECONDS_PATTERN);
  if (!secondsMatch) {
    return undefined;
  }

  const leadingSegments = segments.slice(0, -1);
  if (!leadingSegments.every((segment) => /^\d+$/.test(segment))) {
    return undefined;
  }

  const boundedSegments = segments.length === 3 ? leadingSegments.slice(1) : [];
  if (boundedSegments.some((segment) => Number(segment) >= 60)) {
    return undefined;
  }

  const secondsWhole = Number(secondsMatch[1]);
  if (secondsWhole >= 60) {
    return undefined;
  }

  const hours = segments.length === 3 ? Number(segments[0]) : 0;
  const minutes = Number(segments[segments.length - 2]);
  const wholeSeconds = hours * 3600 + minutes * 60 + secondsWhole;

  return `${wholeSeconds}${secondsMatch[2] || ''}s`;
};

const normalizeDurationOffset = (value: string): string | undefined => {
  const trimmedValue = value.trim();
  if (!trimmedValue) return undefined;
  if (SECONDS_DURATION_PATTERN.test(trimmedValue)) return trimmedValue;
  if (SECONDS_INPUT_PATTERN.test(trimmedValue)) return `${trimmedValue}s`;
  return normalizeTimestampOffset(trimmedValue);
};

const parseDurationSeconds = (value: string): number | null => {
  const normalized = normalizeDurationOffset(value);
  if (!normalized) return null;
  const seconds = Number(normalized.slice(0, -1));
  return Number.isFinite(seconds) ? seconds : null;
};

const normalizeVideoFps = (value: string): number | undefined => {
  const fps = Number(value.trim());
  return Number.isFinite(fps) && fps > 0 && fps <= 24 ? fps : undefined;
};

// Per-unit token cost of each detail level (Gemini 3 models), used for the
// inline estimate. Source: https://ai.google.dev/gemini-api/docs/media-resolution
const RESOLUTION_TOKEN_ESTIMATES: Record<'image' | 'video' | 'pdf', Partial<Record<MediaResolution, number>>> = {
  image: {
    [MediaResolution.MEDIA_RESOLUTION_LOW]: 280,
    [MediaResolution.MEDIA_RESOLUTION_MEDIUM]: 560,
    [MediaResolution.MEDIA_RESOLUTION_HIGH]: 1120,
    [MediaResolution.MEDIA_RESOLUTION_ULTRA_HIGH]: 2240,
  },
  video: {
    [MediaResolution.MEDIA_RESOLUTION_LOW]: 70,
    [MediaResolution.MEDIA_RESOLUTION_MEDIUM]: 70,
    [MediaResolution.MEDIA_RESOLUTION_HIGH]: 280,
  },
  pdf: {
    [MediaResolution.MEDIA_RESOLUTION_LOW]: 280,
    [MediaResolution.MEDIA_RESOLUTION_MEDIUM]: 560,
    [MediaResolution.MEDIA_RESOLUTION_HIGH]: 1120,
  },
};

type FileConfigModalContentProps = Omit<FileConfigModalProps, 'file'> & {
  file: UploadedFile;
};

const FileConfigModalContent: React.FC<FileConfigModalContentProps> = ({
  isOpen,
  onClose,
  file,
  onSave,
  isGemini3,
  globalMediaResolution,
}) => {
  const [draft, setDraft] = useState<FileConfigurationDraft>(() => buildDraft(file));
  const { isVideo, isYoutube, isImage, isPdf, isAudio } = getFileKindFlags(file);
  const supportsVideoConfiguration = isVideo || isYoutube;
  const supportsTimeRange = supportsVideoConfiguration || (isGemini3 && isAudio);
  const documentKind = isGemini3 ? getGeminiDocumentKind(file) : undefined;
  const sliceFields =
    documentKind === 'pages' ? (['startPage', 'endPage'] as const) : (['sheetIndex', 'visibleCells'] as const);
  const validIndex = (value: string) =>
    !value.trim() || (/^[1-9]\d*$/.test(value.trim()) && Number(value) <= 2147483647);
  const hasInvalidSlice =
    documentKind === 'pages'
      ? !validIndex(draft.startPage) ||
        !validIndex(draft.endPage) ||
        Boolean(draft.startPage && draft.endPage && Number(draft.endPage) < Number(draft.startPage))
      : documentKind === 'spreadsheet' &&
        (!validIndex(draft.sheetIndex) ||
          Boolean(
            draft.visibleCells.trim() &&
            !/^\$?[a-z]+\$?[1-9]\d*(?::\$?[a-z]+\$?[1-9]\d*)?$/i.test(draft.visibleCells.trim()),
          ));
  const { t } = useI18n();

  // Derived (not mirrored) validation so every keystroke re-evaluates without
  // extra state or effects.
  const startOffsetError =
    supportsTimeRange && draft.startOffset.trim() && !normalizeDurationOffset(draft.startOffset)
      ? t('fileSettingsErrorOffset')
      : undefined;
  const endOffsetFormatError =
    supportsTimeRange && draft.endOffset.trim() && !normalizeDurationOffset(draft.endOffset)
      ? t('fileSettingsErrorOffset')
      : undefined;
  const startSeconds = supportsTimeRange ? parseDurationSeconds(draft.startOffset) : null;
  const endSeconds = supportsTimeRange ? parseDurationSeconds(draft.endOffset) : null;
  const endOffsetError =
    endOffsetFormatError ??
    (startSeconds !== null && endSeconds !== null && endSeconds <= startSeconds
      ? t('fileSettingsErrorEndBeforeStart')
      : undefined);
  const fpsError =
    supportsVideoConfiguration && draft.fps.trim() && normalizeVideoFps(draft.fps) === undefined
      ? t('fileSettingsErrorFps')
      : undefined;
  const hasErrors = Boolean(startOffsetError || endOffsetError || fpsError || hasInvalidSlice);

  // Echo the canonical "Ns" form back into the field on blur so the user sees
  // what will actually be sent (e.g. "01:15" → "75s").
  const handleOffsetBlur = (field: 'startOffset' | 'endOffset', value: string) => {
    const normalized = normalizeDurationOffset(value);
    if (normalized && normalized !== value.trim()) {
      setDraft((prev) => ({ ...prev, [field]: normalized }));
    }
  };

  const handleFpsBlur = (value: string) => {
    const fps = normalizeVideoFps(value);
    if (fps !== undefined && String(fps) !== value.trim()) {
      setDraft((prev) => ({ ...prev, fps: String(fps) }));
    }
  };

  const handleSave = () => {
    if (hasErrors) return;

    const updates: AttachmentConfiguration = {};

    if (supportsTimeRange) {
      const metadata: VideoMetadata = {};
      const normalizedStartOffset = normalizeDurationOffset(draft.startOffset);
      const normalizedEndOffset = normalizeDurationOffset(draft.endOffset);

      if (normalizedStartOffset) {
        metadata.startOffset = normalizedStartOffset;
      }

      if (normalizedEndOffset) {
        metadata.endOffset = normalizedEndOffset;
      }

      const normalizedFps = supportsVideoConfiguration ? normalizeVideoFps(draft.fps) : undefined;
      if (normalizedFps) {
        metadata.fps = normalizedFps;
      }

      if (Object.keys(metadata).length > 0) {
        updates.videoMetadata = metadata;
      } else if (file.videoMetadata) {
        updates.videoMetadata = undefined;
      }
    }

    if (documentKind) {
      const entries = sliceFields
        .filter((field) => draft[field].trim())
        .map((field) => [field, field === 'visibleCells' ? draft[field].trim().toUpperCase() : Number(draft[field])]);
      updates.documentSlice = entries.length ? Object.fromEntries(entries) : undefined;
    }

    if (isGemini3 && draft.mediaResolution) {
      updates.mediaResolution = draft.mediaResolution as MediaResolution;
    } else if (isGemini3 && file.mediaResolution && !draft.mediaResolution) {
      updates.mediaResolution = undefined;
    }

    onSave(file.id, updates);
    onClose();
  };

  const showResolutionSettings = isGemini3 && (isImage || supportsVideoConfiguration || isPdf || !!documentKind);

  const estimateKind: 'image' | 'video' | 'pdf' | undefined = isImage
    ? 'image'
    : isPdf
      ? 'pdf'
      : supportsVideoConfiguration
        ? 'video'
        : undefined;
  const estimateCount =
    estimateKind && draft.mediaResolution ? RESOLUTION_TOKEN_ESTIMATES[estimateKind][draft.mediaResolution] : undefined;
  const tokenEstimate =
    estimateKind && estimateCount !== undefined
      ? interpolate(
          t(
            estimateKind === 'image'
              ? 'fileSettingsTokenPerImage'
              : estimateKind === 'pdf'
                ? 'fileSettingsTokenPerPage'
                : 'fileSettingsTokenPerFrame',
          ),
          { count: estimateCount },
        )
      : undefined;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={t('fileSettingsTitle')}
      contentClassName="flex max-h-[calc(100dvh-1rem)] w-full max-w-md flex-col overflow-hidden rounded-xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-2xl sm:max-h-[calc(100dvh-2rem)]"
    >
      <FileConfigHeader
        onClose={onClose}
        showResolutionSettings={showResolutionSettings}
        isVideo={supportsVideoConfiguration}
        fileName={file.name}
        fileSize={file.size}
        fileType={file.type}
        isYoutube={isYoutube}
      />

      <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6">
        {showResolutionSettings && (
          <ResolutionConfig
            mediaResolution={draft.mediaResolution}
            setMediaResolution={(value) => setDraft((prev) => ({ ...prev, mediaResolution: value }))}
            allowUltraHigh={isImage}
            globalMediaResolution={globalMediaResolution}
            tokenEstimate={tokenEstimate}
            kind={estimateKind}
          />
        )}

        {documentKind && (
          <div className="grid grid-cols-2 gap-3">
            {sliceFields.map((field) => (
              <label key={field} className="space-y-1 text-sm">
                <span>{t(`fileSlice_${field}`)}</span>
                <input
                  className="w-full rounded border border-[var(--theme-border-primary)] bg-transparent p-2"
                  inputMode={field === 'visibleCells' ? 'text' : 'numeric'}
                  placeholder={field === 'visibleCells' ? 'A1:D10' : undefined}
                  value={draft[field]}
                  onChange={(event) => {
                    const value = event.target.value;
                    setDraft((previous) => ({ ...previous, [field]: value }));
                  }}
                />
              </label>
            ))}
            {hasInvalidSlice && (
              <p role="alert" className="col-span-2 text-sm text-red-500">
                {t('fileSliceInvalid')}
              </p>
            )}
          </div>
        )}
        {supportsTimeRange && !supportsVideoConfiguration && (
          <div className="grid grid-cols-2 gap-3">
            {(['startOffset', 'endOffset'] as const).map((field) => (
              <label key={field} className="space-y-1 text-sm">
                <span>{t(`fileSlice_${field}`)}</span>
                <input
                  className="w-full rounded border border-[var(--theme-border-primary)] bg-transparent p-2"
                  placeholder="00:30"
                  value={draft[field]}
                  onBlur={(event) => handleOffsetBlur(field, event.target.value)}
                  onChange={(event) => {
                    const value = event.target.value;
                    setDraft((previous) => ({ ...previous, [field]: value }));
                  }}
                />
              </label>
            ))}
            {(startOffsetError || endOffsetError) && (
              <p role="alert" className="col-span-2 text-sm text-red-500">
                {startOffsetError || endOffsetError}
              </p>
            )}
          </div>
        )}

        {supportsVideoConfiguration && (
          <VideoConfig
            startOffset={draft.startOffset}
            setStartOffset={(value) => setDraft((prev) => ({ ...prev, startOffset: value }))}
            setStartOffsetBlur={(value) => handleOffsetBlur('startOffset', value)}
            startOffsetError={startOffsetError}
            endOffset={draft.endOffset}
            setEndOffset={(value) => setDraft((prev) => ({ ...prev, endOffset: value }))}
            setEndOffsetBlur={(value) => handleOffsetBlur('endOffset', value)}
            endOffsetError={endOffsetError}
            fps={draft.fps}
            setFps={(value) => setDraft((prev) => ({ ...prev, fps: value }))}
            setFpsBlur={handleFpsBlur}
            fpsError={fpsError}
            onResetOffsets={() => setDraft((prev) => ({ ...prev, startOffset: '', endOffset: '' }))}
            startSeconds={startSeconds}
            endSeconds={endSeconds}
            perFrameTokens={
              (draft.mediaResolution || globalMediaResolution) === MediaResolution.MEDIA_RESOLUTION_HIGH ? 280 : 70
            }
          />
        )}
      </div>
      <FileConfigFooter onClose={onClose} onSave={handleSave} disabled={hasErrors} />
    </Modal>
  );
};

export const FileConfigModal: React.FC<FileConfigModalProps> = (props) => {
  const { file, isOpen } = props;

  if (!file) return null;

  return <FileConfigModalContent key={`${file.id}:${isOpen ? 'open' : 'closed'}`} {...props} file={file} />;
};
