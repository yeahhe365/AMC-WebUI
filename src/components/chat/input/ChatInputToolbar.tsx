import React from 'react';
import { AddFileByIdInput } from './toolbar/AddFileByIdInput';
import { AddUrlInput } from './toolbar/AddUrlInput';
import { AspectRatioSelector } from './toolbar/AspectRatioSelector';
import { ImageSizeSelector } from './toolbar/ImageSizeSelector';
import { ImageOutputModeSelector } from './toolbar/ImageOutputModeSelector';
import { QuadImageToggle } from './toolbar/QuadImageToggle';
import { TtsVoiceSelector } from './toolbar/TtsVoiceSelector';
import { LanguageDirectionSelector } from './toolbar/LanguageDirectionSelector';
import { MediaResolutionSelector } from './toolbar/MediaResolutionSelector';
import { TranscribeCluster } from './toolbar/TranscribeCluster';
import { Clapperboard } from 'lucide-react';
import { useChatStore } from '@/stores/chatStore';
import { useChatInputToolbarContext } from './ChatInputContext';
import { useI18n } from '@/contexts/I18nContext';
import { useHorizontalScroll } from '@/hooks/ui/useHorizontalScroll';
import { TOOLBAR_IMAGE_CLUSTER_CLASS } from '@/constants/designTokens';
import { GEMINI_PROVIDER_ID } from '@/types';
import { isNanoBanana3Model, isOmniVideoModel } from '@/utils/model/modelCapabilities';
import styles from './ChatInputToolbar.module.css';

const NanoBanana3ModeSelector = React.lazy(() => import('./toolbar/NanoBanana3ModeSelector'));

const ChatInputToolbarComponent: React.FC = () => {
  const { t } = useI18n();
  const {
    appSettings,
    currentChatSettings,
    capabilities,
    isLoading,
    setCurrentChatSettings,
    onToggleQuadImages,
    showAddByIdInput,
    fileIdInput,
    setFileIdInput,
    onAddFileByIdSubmit,
    onCancelAddById,
    isAddingById,
    showAddByUrlInput,
    urlInput,
    setUrlInput,
    onAddUrlSubmit,
    onCancelAddUrl,
    isAddingByUrl,
    ttsContext,
    onEditTtsContext,
    onAttachmentAction,
  } = useChatInputToolbarContext();
  const {
    isImageGenerationModel,
    isGemini3ImageModel,
    isTtsModel,
    isNativeAudioModel,
    isLiveTranslate,
    supportedAspectRatios,
    supportedImageSizes,
  } = capabilities;
  const aspectRatio = useChatStore((state) => state.aspectRatio);
  const setAspectRatio = useChatStore((state) => state.setAspectRatio);
  const imageSize = useChatStore((state) => state.imageSize);
  const setImageSize = useChatStore((state) => state.setImageSize);
  const imageOutputMode = useChatStore((state) => state.imageOutputMode);
  const setImageOutputMode = useChatStore((state) => state.setImageOutputMode);
  const fileError = useChatStore((state) => state.appFileError);
  const providerId = currentChatSettings?.providerId;
  const isGeminiNative = providerId === undefined || providerId === GEMINI_PROVIDER_ID;
  const showOmniNotice = isGeminiNative && isOmniVideoModel(currentChatSettings?.modelId ?? '');
  const showNanoBanana3Modes = isGeminiNative && isNanoBanana3Model(currentChatSettings?.modelId ?? '');
  const imageMode = showNanoBanana3Modes ? currentChatSettings?.nanoBanana3Mode : undefined;

  const ttsVoice = currentChatSettings?.ttsVoice;
  const mediaResolution = currentChatSettings?.mediaResolution;
  const generateQuadImages = appSettings.generateQuadImages ?? false;
  const setTtsVoice = (voice: string) => setCurrentChatSettings((prev) => ({ ...prev, ttsVoice: voice }));
  const setMediaResolution = (resolution: typeof mediaResolution) =>
    setCurrentChatSettings((prev) => ({ ...prev, mediaResolution: resolution }));
  const showAspectRatio = isGeminiNative && (isImageGenerationModel || isGemini3ImageModel) && !!aspectRatio;
  // Only show size control when the user has a real choice.
  const showImageSize = isGeminiNative && !!supportedImageSizes && supportedImageSizes.length > 1 && !!imageSize;
  const showImageOutputMode = isGeminiNative && isImageGenerationModel && !!imageOutputMode && imageMode !== 'svg';
  const showQuadToggle =
    isGeminiNative && (isImageGenerationModel || isGemini3ImageModel) && imageMode !== 'svg' && imageMode !== 'mask';
  const showImageCluster =
    showNanoBanana3Modes || showAspectRatio || showImageSize || showImageOutputMode || showQuadToggle;
  const { scrollRef, checkScroll, fadeClass } = useHorizontalScroll(showImageCluster);

  // Allow voice selection for TTS and Native Audio (Live) models, except Live Translate
  // and Live Transcribe (which output translated speech or text only).
  const canShowTtsVoice =
    isGeminiNative &&
    (isTtsModel || isNativeAudioModel) &&
    !isLiveTranslate &&
    !capabilities.isLiveTranscribe &&
    Boolean(ttsVoice);

  // Live Translate models show a language-direction selector instead of voice
  const canShowLanguageDirection = isGeminiNative && isLiveTranslate;

  // Show Media Resolution selector for Native Audio multimodal (Live API) to control stream quality
  const canShowMediaResolution =
    isGeminiNative &&
    isNativeAudioModel &&
    !isLiveTranslate &&
    !capabilities.isLiveTranscribe &&
    Boolean(mediaResolution);

  // Show transcription settings for the file transcription models.
  const canShowTranscribeCluster = isGeminiNative && capabilities.isTranscribeModel && !capabilities.isLiveTranscribe;
  const canShowTtsDirectorNotes = isGeminiNative && isTtsModel;
  const canShowAddByIdInput = isGeminiNative && showAddByIdInput;
  const canShowAddByUrlInput = isGeminiNative && showAddByUrlInput;

  const hasVisibleContent =
    showOmniNotice ||
    showImageCluster ||
    canShowTtsVoice ||
    canShowLanguageDirection ||
    canShowMediaResolution ||
    canShowTranscribeCluster ||
    canShowTtsDirectorNotes ||
    fileError ||
    canShowAddByIdInput ||
    canShowAddByUrlInput;

  return (
    <div
      className={`flex flex-col gap-1 transition-all duration-200 ease-out ${
        hasVisibleContent ? 'mb-1.5 opacity-100' : 'opacity-0 -translate-y-1 h-0 overflow-hidden pointer-events-none'
      }`}
    >
      {showOmniNotice && (
        <p data-testid="omni-cost-notice" className="text-xs text-[var(--theme-text-tertiary)]">
          {t('omniCostNotice')}
        </p>
      )}
      {(showImageCluster ||
        canShowTtsVoice ||
        canShowLanguageDirection ||
        canShowMediaResolution ||
        canShowTranscribeCluster ||
        canShowTtsDirectorNotes) && (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {canShowTranscribeCluster && (
            <TranscribeCluster
              currentChatSettings={currentChatSettings}
              setCurrentChatSettings={setCurrentChatSettings}
              onAttachmentAction={onAttachmentAction}
            />
          )}
          {canShowTtsVoice && <TtsVoiceSelector ttsVoice={ttsVoice} setTtsVoice={setTtsVoice} />}
          {canShowLanguageDirection && <LanguageDirectionSelector />}
          {canShowTtsDirectorNotes && (
            <button
              type="button"
              onClick={onEditTtsContext}
              className={`flex items-center gap-2 h-9 px-3 rounded-lg text-xs font-medium transition-colors duration-150 border focus:outline-none focus:ring-2 focus:ring-[var(--theme-border-focus)] ${
                ttsContext && ttsContext.trim()
                  ? 'bg-[var(--theme-bg-accent)]/10 text-[var(--theme-text-link)] border-[var(--theme-border-focus)]'
                  : 'bg-[var(--theme-bg-input)] text-[var(--theme-text-primary)] border-[var(--theme-border-secondary)] hover:border-[var(--theme-border-focus)]'
              }`}
              title={t('ttsDirectorNotesTitle')}
            >
              <div className="flex items-center gap-2">
                <Clapperboard
                  size={14}
                  strokeWidth={1.5}
                  className={
                    ttsContext && ttsContext.trim()
                      ? 'text-[var(--theme-text-link)]'
                      : 'text-[var(--theme-text-tertiary)]'
                  }
                />
                <span>{t('ttsDirectorNotesContext')}</span>
              </div>
              {ttsContext && ttsContext.trim() && (
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--theme-text-link)]" />
              )}
            </button>
          )}
          {canShowMediaResolution && mediaResolution !== undefined && (
            <MediaResolutionSelector mediaResolution={mediaResolution} setMediaResolution={setMediaResolution} />
          )}
          {showImageCluster && (
            <div
              ref={scrollRef}
              onScroll={checkScroll}
              data-horizontal-scroll=""
              data-testid="image-settings-cluster"
              className={`${TOOLBAR_IMAGE_CLUSTER_CLASS} min-w-0 max-w-full no-scrollbar ${styles.imageSettings} ${fadeClass}`}
            >
              {showAspectRatio && (
                <AspectRatioSelector
                  aspectRatio={aspectRatio!}
                  setAspectRatio={setAspectRatio!}
                  supportedRatios={supportedAspectRatios}
                />
              )}
              {showImageSize && (
                <ImageSizeSelector
                  imageSize={imageSize!}
                  setImageSize={setImageSize!}
                  supportedSizes={supportedImageSizes}
                />
              )}
              {showImageOutputMode && (
                <ImageOutputModeSelector imageOutputMode={imageOutputMode!} setImageOutputMode={setImageOutputMode!} />
              )}
              {showNanoBanana3Modes && (
                <React.Suspense fallback={null}>
                  <NanoBanana3ModeSelector
                    mode={imageMode}
                    onChange={(nanoBanana3Mode) => setCurrentChatSettings((prev) => ({ ...prev, nanoBanana3Mode }))}
                  />
                </React.Suspense>
              )}
              {showQuadToggle && <QuadImageToggle enabled={generateQuadImages!} onToggle={onToggleQuadImages!} />}
              {imageMode === 'mask' && (
                <p className="basis-full text-xs text-[var(--theme-text-secondary)]">{t('nanoBanana3MaskHint')}</p>
              )}
            </div>
          )}
        </div>
      )}
      {fileError && (
        <div className="p-2 text-sm text-[var(--theme-text-danger)] bg-[var(--theme-bg-error-message)] border border-[var(--theme-bg-danger)] rounded-md animate-in fade-in duration-150">
          {fileError}
        </div>
      )}
      {canShowAddByIdInput && (
        <AddFileByIdInput
          fileIdInput={fileIdInput}
          setFileIdInput={setFileIdInput}
          onAddFileByIdSubmit={onAddFileByIdSubmit}
          onCancel={onCancelAddById}
          isAddingById={isAddingById}
          isLoading={isLoading}
        />
      )}
      {canShowAddByUrlInput && (
        <AddUrlInput
          urlInput={urlInput}
          setUrlInput={setUrlInput}
          onAddUrlSubmit={onAddUrlSubmit}
          onCancel={onCancelAddUrl}
          isAddingByUrl={isAddingByUrl}
          isLoading={isLoading}
        />
      )}
    </div>
  );
};

export const ChatInputToolbar = React.memo(ChatInputToolbarComponent);
