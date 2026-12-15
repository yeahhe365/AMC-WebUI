import React, { useCallback } from 'react';
import { ChatInputToolbar } from './ChatInputToolbar';
import { ChatInputActions } from './ChatInputActions';
import { SlashCommandMenu } from './SlashCommandMenu';
import { ChatSuggestions } from './area/ChatSuggestions';
import { ChatQuoteDisplay } from './area/ChatQuoteDisplay';
import { ChatFilePreviewList } from './area/ChatFilePreviewList';
import { ChatTextArea } from './area/ChatTextArea';
import { LiveStatusBanner } from './LiveStatusBanner';
import { QueuedSubmissionList } from './QueuedSubmissionList';
import { HiddenFileInputs } from './files/HiddenFileInputs';
import { getChatInputAreaLayout } from './chatInputAreaLayout';
import { closeMediaNavPanel, useMediaNavStore, type MediaNavKind } from '@/stores/mediaNavStore';
import { useChatStore } from '@/stores/chatStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { FOCUS_BLOCKING_SELECTOR } from '@/constants/layout';
import { selectSessionMediaFiles } from '@/utils/media-nav/sessionMediaFiles';
import { applyMediaNavKindToSettings } from '@/utils/media-nav/mediaNavSettings';
import { collapseSidebarIfNarrowScreen } from '@/utils/media-nav/mediaNavResponsive';
import { focusChatInput } from '@/utils/chat-input/focus';
import { useI18n } from '@/contexts/I18nContext';
import { useChatInputContext } from './ChatInputContext';
import { ChatInputExpandCorner } from './ChatInputExpandCorner';
import { useChatInputExpandSizing } from './useChatInputExpandSizing';
import { useCompactChatInputPresentation } from './useCompactChatInputPresentation';
import { getChatInputPlaceholder } from '@/utils/chat-input/chatInputPlaceholder';
import { shouldShowChatSuggestions } from '@/utils/chat-input/chatInputSuggestionsVisibility';
import { GEMINI_PROVIDER_ID } from '@/types';
import { getGeminiSpecializedMode } from '@/utils/model/geminiSpecializedMode';
import { DecisionTemplateSelect } from './DecisionTemplateSelect';

export const ChatInputArea: React.FC = () => {
  const { t } = useI18n();
  const {
    chatInput,
    inputState,
    capabilities,
    liveApi,
    modalsState,
    localFileState,
    slashCommandState,
    handlers,
    inputDisabled,
    initialTextareaHeight,
    queuedSubmissionsView,
  } = useChatInputContext();

  const isFullscreen = inputState.isFullscreen;
  const providerId = chatInput.currentChatSettings?.providerId;
  const isGeminiNative = providerId === undefined || providerId === GEMINI_PROVIDER_ID;
  const specializedMode = isGeminiNative
    ? getGeminiSpecializedMode(chatInput.currentChatSettings?.modelId ?? '')
    : undefined;
  const isDecision = specializedMode === 'decision';
  const { setCurrentChatSettings } = chatInput;
  const isMediaNavOpen = useMediaNavStore((state) => state.isOpen);
  const mediaNavOpenKind = useMediaNavStore((state) => state.openKind);
  const isPdfNavOpen = isMediaNavOpen && mediaNavOpenKind === 'pdf';
  const isVideoNavOpen = isMediaNavOpen && mediaNavOpenKind === 'video';
  const isAudioNavOpen = isMediaNavOpen && mediaNavOpenKind === 'audio';
  const isImageNavOpen = isMediaNavOpen && mediaNavOpenKind === 'image';

  const isPdfNavActive = Boolean(chatInput.currentChatSettings?.isPdfNavEnabled) || isPdfNavOpen;
  const isVideoNavActive = Boolean(chatInput.currentChatSettings?.isVideoNavEnabled) || isVideoNavOpen;
  const isAudioNavActive = Boolean(chatInput.currentChatSettings?.isAudioNavEnabled) || isAudioNavOpen;
  const isImageNavActive = Boolean(chatInput.currentChatSettings?.isImageNavEnabled) || isImageNavOpen;

  const activeMediaNavKind: MediaNavKind | null =
    mediaNavOpenKind ??
    (isVideoNavActive
      ? 'video'
      : isPdfNavActive
        ? 'pdf'
        : isAudioNavActive
          ? 'audio'
          : isImageNavActive
            ? 'image'
            : null);

  const toggleMediaNav = useCallback(
    (kind: MediaNavKind, isActive: boolean) => {
      const next = !isActive;
      if (next) {
        collapseSidebarIfNarrowScreen();
        useMediaNavStore.getState().openAs(kind);
      } else {
        closeMediaNavPanel();
      }
      setCurrentChatSettings((prev) => ({
        ...applyMediaNavKindToSettings(prev, next ? kind : null),
        ...(next
          ? {
              ...(prev.isOpenUiFormattingEnabled ? { isOpenUiEnabled: false } : {}),
              isOpenUiFormattingEnabled: false,
              taskSuggestionMode: null,
              visionPromptMode: null,
            }
          : {}),
      }));
      useSettingsStore.getState().setAppSettings((prev) => applyMediaNavKindToSettings(prev, next ? kind : null));
      focusChatInput(0, { caret: 'end', retries: 4 });
      inputState.textareaRef.current?.focus();
    },
    [setCurrentChatSettings, inputState.textareaRef],
  );

  const handleToggleImageNav = useCallback(
    () => toggleMediaNav('image', isImageNavActive),
    [toggleMediaNav, isImageNavActive],
  );
  const handleTogglePdfNav = useCallback(() => toggleMediaNav('pdf', isPdfNavActive), [toggleMediaNav, isPdfNavActive]);
  const handleToggleVideoNav = useCallback(
    () => toggleMediaNav('video', isVideoNavActive),
    [toggleMediaNav, isVideoNavActive],
  );
  const handleToggleAudioNav = useCallback(
    () => toggleMediaNav('audio', isAudioNavActive),
    [toggleMediaNav, isAudioNavActive],
  );
  const isAnimatingSend = inputState.isAnimatingSend;
  const isMobile = inputState.isMobile;
  const isConverting = localFileState.isConverting;
  const isExpanded = isFullscreen;

  const activeMessages = useChatStore((state) => state.activeMessages);
  const isSessionEmpty = activeMessages.length === 0;
  const media = selectSessionMediaFiles({ selectedFiles: chatInput.selectedFiles, activeMessages });
  const firstUserMessage = activeMessages.find((message) => message.role === 'user');
  const showSuggestions = shouldShowChatSuggestions({
    canGenerateSuggestions: capabilities.permissions.canGenerateSuggestions,
    isExpanded,
    isSessionEmpty,
    firstUserMessage,
    currentChatSettings: chatInput.currentChatSettings,
  });
  const showFormattingControl =
    capabilities.permissions.canGenerateSuggestions && !isExpanded && Boolean(chatInput.onOrganizeInfoClick);

  const {
    wrapperClass,
    innerContainerClass,
    formClass,
    inputContainerClass,
    queuedSubmissionContainerClass,
    actionsContainerClass,
  } = getChatInputAreaLayout({ isAnimatingSend });

  const fontSize = chatInput.appSettings?.baseFontSize ?? 14;
  const minHeightProp = isMobile ? 28 : undefined;

  const {
    isShortViewport,
    frameRef,
    frameStyle,
    compactFrameStyle,
    editorContentStyle,
    compactEditorContentStyle,
    editorElementStyle,
    isResizing,
    startResize,
    handleResizeKeyDown,
    handleTransitionEnd,
    toggleExpanded,
    restoreDefaultHeight,
    hasCustomHeight,
    maxHeight,
    minHeight,
    resizeHandleValue,
  } = useChatInputExpandSizing({
    fontSize,
    isExpanded,
    onExpandedChange: (next) => {
      if (next !== isExpanded) inputState.handleToggleFullscreen();
    },
    focusEditor: () => inputState.textareaRef.current?.focus(),
    minHeight: minHeightProp,
  });

  const handleExpandControlClick = useCallback(() => {
    if (hasCustomHeight) {
      restoreDefaultHeight();
      return;
    }

    toggleExpanded();
  }, [hasCustomHeight, restoreDefaultHeight, toggleExpanded]);

  const isComposingRef = React.useRef(false);
  const isComposingNow = useCallback(() => isComposingRef.current, []);
  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
    handlers.onCompositionStart();
  }, [handlers]);
  const handleCompositionEnd = useCallback(
    (value: string) => {
      isComposingRef.current = false;
      handlers.onCompositionEnd(value);
    },
    [handlers],
  );

  const { isCompact, requestMeasurement } = useCompactChatInputPresentation({
    enabled: !hasCustomHeight && !isMobile,
    frameRef,
    isComposing: isComposingNow,
  });

  React.useEffect(() => {
    requestMeasurement();
  }, [inputState.inputText, requestMeasurement]);

  const handleInputShellClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    // Portalled menus bubble through the React tree, even when tapping their labels or padding.
    if (
      !(target instanceof Element) ||
      !event.currentTarget.contains(target) ||
      target.closest(FOCUS_BLOCKING_SELECTOR)
    ) {
      return;
    }
    inputState.textareaRef.current?.focus();
  };

  const fileInputState: React.ComponentProps<typeof HiddenFileInputs>['fileInputs'] = {
    fileInputRef: modalsState.fileInputRef,
    imageInputRef: modalsState.imageInputRef,
    folderInputRef: modalsState.folderInputRef,
    zipInputRef: modalsState.zipInputRef,
    cameraInputRef: modalsState.cameraInputRef,
    videoInputRef: modalsState.videoInputRef,
    handleFileChange: handlers.handleFileChange,
    handleFolderChange: handlers.handleFolderChange,
    handleZipChange: handlers.handleZipChange,
  };

  const currentFrameStyle = hasCustomHeight || !isCompact ? frameStyle : compactFrameStyle;
  const currentContentStyle = hasCustomHeight || !isCompact ? editorContentStyle : compactEditorContentStyle;
  const compactPreviews = isShortViewport && chatInput.selectedFiles.length > 0 && inputState.quotes.length > 0;
  const constrainDraft = isShortViewport && !hasCustomHeight;

  const inlineSuggestions = isShortViewport || !isSessionEmpty;
  const suggestions = (showSuggestions || showFormattingControl) && (
    <ChatSuggestions
      show
      isSessionEmpty={isSessionEmpty}
      media={media}
      inline={inlineSuggestions}
      showMediaControls={showSuggestions}
      onSuggestionClick={chatInput.onSuggestionClick}
      onOrganizeInfoClick={chatInput.onOrganizeInfoClick}
      isLiveArtifactsPromptActive={chatInput.isLiveArtifactsPromptActive}
      activeTaskSuggestion={chatInput.taskSuggestionMode}
      onToggleTaskSuggestion={chatInput.onToggleTaskSuggestion}
      onToggleBBox={isGeminiNative ? chatInput.onToggleBBox : undefined}
      isBBoxModeActive={chatInput.isBBoxModeActive}
      onToggleGuide={isGeminiNative ? chatInput.onToggleGuide : undefined}
      isGuideModeActive={chatInput.isGuideModeActive}
      onToggleImageNav={isGeminiNative && !capabilities.isGemmaModel ? handleToggleImageNav : undefined}
      isImageNavEnabled={isImageNavActive}
      onTogglePdfNav={isGeminiNative && !capabilities.isGemmaModel ? handleTogglePdfNav : undefined}
      isPdfNavEnabled={isPdfNavActive}
      onToggleVideoNav={isGeminiNative && !capabilities.isGemmaModel ? handleToggleVideoNav : undefined}
      isVideoNavEnabled={isVideoNavActive}
      onToggleAudioNav={isGeminiNative && !capabilities.isGemmaModel ? handleToggleAudioNav : undefined}
      isAudioNavEnabled={isAudioNavActive}
      isFullscreen={isFullscreen}
    />
  );

  return (
    <div className={wrapperClass}>
      {capabilities.isNativeAudioModel && (
        <video
          ref={liveApi.videoRef}
          autoPlay
          muted
          playsInline
          aria-hidden="true"
          className="fixed h-px w-px opacity-0 pointer-events-none"
        />
      )}
      {!inlineSuggestions && <div className="w-full px-2 sm:px-3">{suggestions}</div>}

      <div
        className={`${innerContainerClass} ${constrainDraft ? 'flex max-h-[calc(100dvh-4rem)] flex-col [@media(max-height:300px)]:pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]' : ''}`}
      >
        <div className="relative z-50">
          <ChatInputToolbar />
        </div>

        <LiveStatusBanner
          isConnected={liveApi.isConnected}
          isConnecting={liveApi.isConnecting}
          isSpeaking={liveApi.isSpeaking}
          isReconnecting={liveApi.isReconnecting}
          volume={liveApi.volume}
          error={liveApi.error}
          onDisconnect={liveApi.disconnect}
        />

        <form
          onSubmit={(event) => {
            event.preventDefault();
            handlers.handleSubmit();
          }}
          className={`${formClass} ${constrainDraft ? 'flex min-h-0 flex-col' : ''}`}
        >
          <SlashCommandMenu
            isOpen={slashCommandState.slashCommandState.isOpen}
            commands={slashCommandState.slashCommandState.filteredCommands}
            onSelect={slashCommandState.handleCommandSelect}
            selectedIndex={slashCommandState.slashCommandState.selectedIndex}
            query={slashCommandState.slashCommandState.query}
          />
          {queuedSubmissionsView && (
            <div className={queuedSubmissionContainerClass}>
              <QueuedSubmissionList view={queuedSubmissionsView} />
            </div>
          )}
          <div
            className={`${inputContainerClass} min-h-0 ${hasCustomHeight ? 'expanded' : ''} ${chatInput.isLiveArtifactsPromptActive ? 'border-[var(--theme-border-focus)]/50 shadow-[0_8px_30px_rgba(var(--theme-accent-rgb,37,99,235),0.07)]' : ''}`}
            onClick={handleInputShellClick}
            data-composer-inputbar=""
          >
            {!isCompact && !isMobile && (
              <div
                data-composer-resize-handle=""
                data-resizing={isResizing || undefined}
                role="separator"
                aria-orientation="horizontal"
                aria-valuemin={minHeight}
                aria-valuemax={maxHeight}
                aria-valuenow={resizeHandleValue}
                aria-label={t('chatInputResizeHandleAria')}
                tabIndex={0}
                onMouseDown={startResize}
                onKeyDown={handleResizeKeyDown}
                className="group/composer-resize-handle absolute top-0 right-4 left-4 z-30 h-2 cursor-row-resize [-webkit-app-region:no-drag] focus-visible:outline-none flex items-center justify-center"
              >
                <div className="mx-auto w-10 h-0.5 rounded-full bg-[var(--theme-border-secondary)] opacity-0 transition-all duration-200 group-hover/composer-resize-handle:opacity-100 group-hover/composer-resize-handle:w-16 group-hover/composer-resize-handle:bg-[var(--theme-bg-accent)] group-focus/composer-resize-handle:opacity-100 group-focus/composer-resize-handle:bg-[var(--theme-bg-accent)] group-data-[resizing=true]/composer-resize-handle:bg-[var(--theme-bg-accent)] group-data-[resizing=true]/composer-resize-handle:opacity-100 group-data-[resizing=true]/composer-resize-handle:w-20" />
              </div>
            )}
            {!isCompact && !isMobile && (
              <ChatInputExpandCorner hasCustomHeight={hasCustomHeight} onToggle={handleExpandControlClick} />
            )}
            <div
              className={
                compactPreviews
                  ? 'contents min-[512px]:grid grid-cols-[minmax(0,max-content)_minmax(11rem,1fr)] items-center gap-2'
                  : 'contents'
              }
            >
              <ChatFilePreviewList
                selectedFiles={chatInput.selectedFiles}
                onRemove={handlers.removeSelectedFile}
                onCancelUpload={chatInput.onCancelUpload}
                onConfigure={localFileState.handleConfigureFile}
                onMoveTextToInput={localFileState.handleMoveTextFileToInput}
                onPreview={localFileState.handlePreviewFile}
                isGemini3={capabilities.isGemini3}
              />

              <ChatQuoteDisplay
                quotes={inputState.quotes}
                onRemoveQuote={(targetIndex: number) =>
                  inputState.setQuotes((previousQuotes) =>
                    previousQuotes.filter((_, quoteIndex) => quoteIndex !== targetIndex),
                  )
                }
                themeId={chatInput.themeId}
              />
            </div>

            {isDecision && (
              <div className="px-3 pt-2">
                <DecisionTemplateSelect
                  draft={inputState.inputText}
                  disabled={inputDisabled}
                  onChange={(value) => {
                    inputState.setInputText(value);
                    inputState.textareaRef.current?.focus();
                  }}
                />
              </div>
            )}

            <div
              ref={frameRef}
              data-composer-editor-frame=""
              className={`flex min-w-0 flex-col overflow-hidden transition-[height] ease-out ${
                constrainDraft ? 'max-h-[25dvh] [&_textarea]:min-h-0 [&_textarea]:overflow-y-auto' : ''
              }`}
              onTransitionEnd={handleTransitionEnd}
              style={currentFrameStyle}
            >
              <ChatTextArea
                textareaRef={inputState.textareaRef}
                value={inputState.inputText}
                onChange={handlers.handleInputChange}
                onKeyDown={handlers.handleKeyDown}
                onPaste={handlers.handlePaste}
                onCompositionStart={handleCompositionStart}
                onCompositionEnd={handleCompositionEnd}
                placeholder={getChatInputPlaceholder({
                  isTranscribeModel: capabilities.isTranscribeModel,
                  isMusicGenerationModel: capabilities.isMusicGenerationModel,
                  specializedMode,
                  taskSuggestionMode: chatInput.taskSuggestionMode,
                  activeMediaNavKind,
                  isLiveArtifactsPromptActive: chatInput.isLiveArtifactsPromptActive,
                  t,
                })}
                disabled={inputDisabled}
                isFullscreen={isFullscreen}
                hasCustomHeight={hasCustomHeight}
                isMobile={isMobile}
                initialTextareaHeight={initialTextareaHeight}
                isConverting={isConverting}
                editorContentStyle={currentContentStyle as React.CSSProperties}
                compactEditorContentStyle={compactEditorContentStyle as React.CSSProperties}
                editorElementStyle={editorElementStyle}
                isCompact={isCompact}
              />
            </div>

            <div className={actionsContainerClass}>
              <ChatInputActions>{inlineSuggestions && suggestions}</ChatInputActions>
              <HiddenFileInputs fileInputs={fileInputState} />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
