import type { NanoBanana3Mode, UploadedFile } from '@/types';
import { logService } from '@/services/logService';
import { CODE_EXECUTION_TEXT_FILE_LIMIT_BYTES } from '@/utils/code/codeExecution';
import {
  isAudioFile,
  isImageMimeType,
  isPdfMimeType,
  isTextFile,
  isVideoFile,
} from '@/utils/file/fileTypeClassification';
import { isNavigableVideoFile } from '@/utils/media-nav/sessionMediaFiles';
import { normalizeModelId } from '@/utils/model/modelId';
import {
  isLyria4Model,
  isNanoBanana3Model,
  isOmniVideoModel,
  supportsGeminiImageVideoReferences,
} from '@/utils/model/modelCapabilities';
import type { MessageSenderTranslator } from './messageSenderTypes';

interface MessageSendPermissions {
  canAcceptAttachments: boolean;
  requiresTextPrompt: boolean;
}

interface ValidateMessageBeforeSendOptions {
  text: string;
  files: UploadedFile[];
  permissions: MessageSendPermissions;
  isContinueMode: boolean;
  isServerCodeExecutionEnabled: boolean;
  isGemini3Image: boolean;
  nanoBanana3Mode?: NanoBanana3Mode;
  isTranscribeModel?: boolean;
  isMusicModel?: boolean;
  activeModelId: string;
  t: MessageSenderTranslator;
}

type MessageSendValidationResult = { ok: true } | { ok: false; fileError?: string };

const isHostedGemma4TextImageModel = (modelId: string) => normalizeModelId(modelId).toLowerCase().includes('gemma-4');

export const validateMessageBeforeSend = ({
  text,
  files,
  permissions,
  isContinueMode,
  isServerCodeExecutionEnabled,
  isGemini3Image,
  nanoBanana3Mode,
  isTranscribeModel,
  isMusicModel,
  activeModelId,
  t,
}: ValidateMessageBeforeSendOptions): MessageSendValidationResult => {
  const trimmedText = text.trim();

  const hasUsableFiles = files.some(
    (file) =>
      file.uploadState === 'active' ||
      file.uploadState === 'uploading' ||
      file.uploadState === 'processing_api' ||
      file.isProcessing,
  );

  if (!trimmedText && !permissions.requiresTextPrompt && !isContinueMode && !hasUsableFiles) {
    return { ok: false };
  }

  if (permissions.requiresTextPrompt && !trimmedText) {
    return { ok: false };
  }

  if (
    files.some(
      (file) =>
        !file.omittedFromApiHistory &&
        (file.uploadState === 'failed' || file.uploadState === 'cancelled' || Boolean(file.error)),
    )
  ) {
    logService.warn('Send message blocked: failed or cancelled attachments are still selected.');
    return { ok: false, fileError: t('messageSenderFileUploadFailedBeforeSend') };
  }

  if (isServerCodeExecutionEnabled) {
    const oversizedTextFile = files.find(
      (file) => isTextFile(file) && file.size > CODE_EXECUTION_TEXT_FILE_LIMIT_BYTES,
    );

    if (oversizedTextFile) {
      logService.warn('Send message blocked: code execution text file is too large.', {
        fileName: oversizedTextFile.name,
        fileSize: oversizedTextFile.size,
      });
      return { ok: false, fileError: t('messageSenderCodeExecutionTextFileTooLarge') };
    }
  }

  if (isGemini3Image) {
    const nanoBanana3 = isNanoBanana3Model(activeModelId);
    // The 3.1 image models and Nano Banana 2.1 document image, PDF and video
    // input; Gemini 3 Pro Image takes only images.
    const acceptsVideo = supportsGeminiImageVideoReferences(activeModelId);
    const acceptsPdf = acceptsVideo && !nanoBanana3;
    const hasUnsupportedAttachments = files.some((file) => {
      if (isImageMimeType(file.type)) return false;
      return !((acceptsPdf && isPdfMimeType(file.type)) || (acceptsVideo && isNavigableVideoFile(file)));
    });

    if (hasUnsupportedAttachments) {
      logService.warn('Send message blocked: image model received unsupported attachment types.', {
        activeModelId,
        attachmentTypes: files.map((file) => file.type),
      });
      return {
        ok: false,
        fileError: acceptsPdf
          ? t('messageSenderImageModelSupportsImagePdfVideoOnly')
          : acceptsVideo
            ? t('messageSenderImageModelSupportsImageVideoOnly')
            : t('messageSenderImageModelSupportsImageOnly'),
      };
    }
  }

  if (
    nanoBanana3Mode === 'mask' &&
    (files.length !== 2 || !isImageMimeType(files[0].type) || files[1].type !== 'image/png')
  ) {
    return { ok: false, fileError: t('nanoBanana3MaskHint') };
  }

  const imageReferenceCount = files.filter((file) => isImageMimeType(file.type)).length;
  if (isGemini3Image && imageReferenceCount > 14) {
    logService.warn('Send message blocked: Gemini 3 image model reference image limit exceeded.', {
      imageReferenceCount,
      activeModelId,
    });
    return { ok: false, fileError: t('messageSenderImageReferenceLimit') };
  }

  if (isOmniVideoModel(activeModelId)) {
    if (files.some((file) => !isImageMimeType(file.type))) {
      return { ok: false, fileError: t('omniImagesOnly') };
    }
    if (imageReferenceCount > 6) {
      return { ok: false, fileError: t('omniImageLimit') };
    }
  }

  if (isMusicModel) {
    if (isLyria4Model(activeModelId)) {
      if (files.length > 1 || files.some((file) => !isAudioFile(file))) {
        return { ok: false, fileError: t('messageSenderLyria4SupportsInstrumentalAudioOnly') };
      }
    } else if (files.some((file) => !isImageMimeType(file.type))) {
      return { ok: false, fileError: t('messageSenderMusicSupportsImagesOnly') };
    }
  }

  if (isHostedGemma4TextImageModel(activeModelId)) {
    const hasUnsupportedGemmaAttachment = files.some((file) => !isTextFile(file) && !isImageMimeType(file.type));
    if (hasUnsupportedGemmaAttachment) {
      logService.warn('Send message blocked: hosted Gemma 4 model received unsupported attachment types.', {
        activeModelId,
        attachmentTypes: files.map((file) => file.type),
      });
      return { ok: false, fileError: t('messageSenderGemma4TextImageOnly') };
    }
  }

  if (isTranscribeModel) {
    const usableFiles = files.filter(
      (file) => !file.error && file.uploadState !== 'failed' && file.uploadState !== 'cancelled',
    );
    const hasMediaAttachment = usableFiles.some((file) => isAudioFile(file) || isVideoFile(file));
    if (!hasMediaAttachment && !isContinueMode) {
      logService.warn('Send message blocked: transcribe model requires at least one audio or video attachment.');
      return {
        ok: false,
        fileError: t('messageSenderTranscribeRequiresMedia') || t('messageSenderTranscribeRequiresAudio'),
      };
    }

    const hasUnsupportedAttachment = files.some((file) => !isAudioFile(file) && !isVideoFile(file));
    if (hasUnsupportedAttachment) {
      logService.warn('Send message blocked: transcribe model received non-media attachment types.', {
        activeModelId,
        attachmentTypes: files.map((file) => file.type),
      });
      return { ok: false, fileError: t('messageSenderTranscribeSupportsAudioOnly') };
    }
  }

  if (!permissions.canAcceptAttachments && files.length > 0) {
    logService.warn('Send message blocked: current model does not support file attachments.');
    return { ok: false, fileError: t('messageSenderAttachmentsNotSupported') };
  }

  return { ok: true };
};
