import { logService } from '@/services/logService';
import React, { useContext, useEffect, useLayoutEffect, useMemo } from 'react';
import { ArrowDown } from 'lucide-react';
import { Virtuoso } from 'react-virtuoso';
import { Message } from '@/components/message/Message';
import { TranscriptSearchBar } from './TranscriptSearchBar';
import { useTranscriptSearch, closeTranscriptSearch } from './hooks/useTranscriptSearch';
import { TurnNavigator } from './TurnNavigator';
import { useTurnNavigation } from './hooks/useTurnNavigation';
import { TextSelectionToolbar } from './TextSelectionToolbar';
import { SelectionAskPanel } from './text-selection/SelectionAskPanel';
import { useMessageListUi } from './hooks/useMessageListUi';
import { useMessageListScroll } from './hooks/useMessageListScroll';
import { useExpandedUserMessages } from './hooks/useExpandedUserMessages';
import { MessageListFooter } from './MessageListFooter';
import { MessageListModals } from './MessageListModals';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { isGemini3Model } from '@/utils/model/modelCapabilities';
import { getMcpToolPairs, getVisibleChatMessages } from '@/utils/chat/visibility';
import { useSettingsStore } from '@/stores/settingsStore';
import { useChatStore } from '@/stores/chatStore';
import { useUIStore } from '@/stores/uiStore';
import { useChatState } from '@/hooks/chat/useChatState';
import { useChatInputRuntime, useChatMessageListRuntime } from '@/components/layout/chat-runtime/ChatRuntimeContext';
import { ChatPreviewContext } from '@/components/layout/chat-preview/ChatPreviewContext';
import { useI18n } from '@/contexts/I18nContext';
import { CHAT_INPUT_TEXTAREA_SELECTOR } from '@/constants/layout';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import { formatLiveArtifactFollowupPrompt, type LiveArtifactFollowupPayload } from '@/utils/live-ui/liveUiFollowup';
import { useWindowContext } from '@/contexts/WindowContext';
import { useResponsiveValue } from '@/hooks/ui/useDevice';
import css from './TurnNavigator.module.css';
import { SCROLL_BOTTOM_THRESHOLD_PX } from './hooks/messageScrollSnapshot';

const PHONE_RENDER_BUFFER = { top: 200, bottom: 200 };
const DESKTOP_RENDER_BUFFER = { top: 1200, bottom: 800 };

const MessageSelectionActions: React.FC<
  Pick<React.ComponentProps<typeof TextSelectionToolbar>, 'containerRef' | 'onTTS'>
> = ({ containerRef, onTTS }) => {
  const setCommandedInput = useChatStore((state) => state.setCommandedInput);
  const [selection, setSelection] = React.useState<{ text: string; rect: DOMRect | null } | null>(null);
  const handleQuote = (text: string) => setCommandedInput({ text, id: Date.now(), mode: 'quote' });
  const handleInsert = (text: string) => setCommandedInput({ text, id: Date.now(), mode: 'insert' });

  return (
    <>
      <TextSelectionToolbar
        onQuote={handleQuote}
        onInsert={handleInsert}
        onAsk={(text, rect) => {
          if (text.trim()) setSelection({ text, rect });
        }}
        onTTS={onTTS}
        containerRef={containerRef}
      />
      {selection && (
        <SelectionAskPanel
          selectedText={selection.text}
          anchorRect={selection.rect}
          onClose={() => setSelection(null)}
          onInsert={handleInsert}
          onQuote={handleQuote}
        />
      )}
    </>
  );
};

const MessageListComponent: React.FC = () => {
  const appSettings = useSettingsStore((state) => state.appSettings);
  const { language, t } = useI18n();
  const { document: targetDocument, window: targetWindow } = useWindowContext();
  const transcriptRef = React.useRef<HTMLDivElement>(null);
  const renderBuffer = useResponsiveValue(PHONE_RENDER_BUFFER, DESKTOP_RENDER_BUFFER);
  const messages = useChatStore((state) => state.activeMessages);
  const { activeSessionId, currentChatSettings, isLoading } = useChatState(appSettings);
  const isEditing = useChatStore((state) => Boolean(state.editingMessageId));
  const canFollowUp = !isEditing && !isLoading;
  const chatInputHeight = useUIStore((state) => state.chatInputHeight);
  const { onSendMessage } = useChatInputRuntime();
  const {
    sessionTitle,
    setScrollContainerRef,
    onEditMessage,
    onDeleteMessage,
    onRetryMessage,
    onUpdateMessageFile,
    onFollowUpSuggestionClick,
    onFollowUpSuggestionFill,
    onContinueGeneration,
    onForkMessage,
    onSwitchVariant,
    onQuickTTS,
    onOpenSidePanel,
  } = useChatMessageListRuntime();
  const handleLiveArtifactFollowUp = React.useCallback(
    (payload: LiveArtifactFollowupPayload) => {
      const followupPrompt = formatLiveArtifactFollowupPrompt(payload, language);
      if (!followupPrompt) {
        logService.warn('Ignored invalid OpenUI follow-up payload.');
        return;
      }

      onSendMessage(followupPrompt, { isOpenUiFollowUp: true, files: [] });
    },
    [language, onSendMessage],
  );
  const visibleMessages = useMemo(() => getVisibleChatMessages(messages), [messages]);
  const [deleteRequest, setDeleteRequest] = React.useState<{
    sessionId: string;
    messageId: string;
    trigger: HTMLButtonElement | null;
  } | null>(null);
  useEffect(() => setDeleteRequest(null), [activeSessionId]);

  const requestDeleteMessage = React.useCallback(
    (messageId: string, trigger: HTMLButtonElement | null) => {
      if (activeSessionId) setDeleteRequest({ sessionId: activeSessionId, messageId, trigger });
    },
    [activeSessionId],
  );
  const pendingDelete =
    deleteRequest?.sessionId === activeSessionId &&
    visibleMessages.some((message) => message.id === deleteRequest.messageId)
      ? deleteRequest
      : null;
  const mcpPairs = useMemo(() => getMcpToolPairs(messages), [messages]);
  const mcpPairMap = useMemo(() => new Map(mcpPairs.map((pair) => [pair.parentId, pair])), [mcpPairs]);
  const userMessageCollapse = useExpandedUserMessages(activeSessionId);

  const {
    previewFile,
    isHtmlPreviewModalOpen,
    htmlPreview,
    configuringFile,
    setConfiguringFile,
    handleFileClick,
    closeFilePreviewModal,
    allImages,
    currentImageIndex,
    handlePrevImage,
    handleNextImage,
    handleOpenHtmlPreview,
    handleCloseHtmlPreview,
    handleConfigureFile,
    handleSaveFileConfig,
  } = useMessageListUi({ messages: visibleMessages, onUpdateMessageFile });

  const {
    virtuosoRef,
    captureReadingPosition,
    handleScrollerRef,
    atBottom,
    setAtBottom,
    handleTotalListHeightChanged,
    isScrollRestored,
    initialTopMostItemIndex,
    scrollToTurn,
    scrollToMessage,
    scrollToBottom,
    scrollerRef,
    handleScroll,
  } = useMessageListScroll({ messages: visibleMessages, setScrollContainerRef, activeSessionId, chatInputHeight });

  const pendingScrollToLatestId = useChatStore((state) => state.pendingScrollToLatestId);
  const latestMessageId = visibleMessages.at(-1)?.id;
  useEffect(() => {
    if (!pendingScrollToLatestId || pendingScrollToLatestId !== latestMessageId) return;
    useChatStore.setState({ pendingScrollToLatestId: null });
    scrollToBottom('auto');
  }, [latestMessageId, pendingScrollToLatestId, scrollToBottom]);

  const search = useTranscriptSearch({
    messages: visibleMessages,
    scroller: scrollerRef,
    scrollToMessage,
    userMessageCollapse,
    chatInputHeight,
  });

  const previewScrollRef = useContext(ChatPreviewContext)?.captureReadingPosition;
  useLayoutEffect(() => {
    if (!previewScrollRef) return;
    previewScrollRef.current = captureReadingPosition;
    return () => {
      previewScrollRef.current = null;
    };
  }, [captureReadingPosition, previewScrollRef]);

  const { turnItems, activeTurn, busyTurn, messageTurnMap, handleNavigateTurn } = useTurnNavigation({
    messages: visibleMessages,
    scroller: scrollerRef,
    atBottom,
    scrollToTurn,
  });

  const messageRowClass = `${css.messageRow} ${turnItems.length >= 2 ? css.messageRowWithRail : ''}`;
  const isGemini3 = useMemo(() => isGemini3Model(currentChatSettings.modelId), [currentChatSettings.modelId]);
  const followOutput = React.useCallback((isAtBottom: boolean) => (isAtBottom ? 'auto' : false), []);
  const VirtuosoFooter = React.useCallback(
    () => <MessageListFooter chatInputHeight={chatInputHeight} />,
    [chatInputHeight],
  );
  const virtuosoComponents = React.useMemo(
    () => ({
      Footer: VirtuosoFooter,
    }),
    [VirtuosoFooter],
  );
  const renderMessageItem = React.useCallback(
    (index: number, message: (typeof visibleMessages)[number]) => {
      const pair = mcpPairMap.get(message.id);
      const turn = messageTurnMap.get(message.id);
      return (
        // flow-root contains the message's top margins inside the item wrapper;
        // collapsed-through margins otherwise create gaps Virtuoso never
        // measures, shifting every scroll target (incl. the true bottom) short.
        <div
          className={`flow-root pl-2 pr-2 sm:pl-2.5 sm:pr-3 mx-auto w-full ${messageRowClass}`}
          data-chat-turn={turn}
          data-message-index={index}
        >
          <Message
            key={message.id}
            message={message}
            hasUserPrompt={turn !== undefined}
            sessionTitle={sessionTitle}
            prevMessage={index > 0 ? visibleMessages[index - 1] : undefined}
            messageIndex={index}
            onEditMessage={onEditMessage}
            onDeleteMessage={requestDeleteMessage}
            onRetryMessage={onRetryMessage}
            onImageClick={handleFileClick}
            onOpenHtmlPreview={handleOpenHtmlPreview}
            onLiveArtifactFollowUp={canFollowUp ? handleLiveArtifactFollowUp : undefined}
            showThoughts={currentChatSettings.showThoughts}
            onContinueGeneration={onContinueGeneration}
            onForkMessage={onForkMessage}
            onSwitchVariant={onSwitchVariant}
            onSuggestionClick={canFollowUp ? onFollowUpSuggestionClick : undefined}
            onSuggestionFill={onFollowUpSuggestionFill}
            onOpenSidePanel={onOpenSidePanel}
            onConfigureFile={message.role === 'user' ? handleConfigureFile : undefined}
            isGemini3={isGemini3}
            userMessageCollapse={userMessageCollapse}
            mcpPair={pair}
          />
        </div>
      );
    },
    [
      canFollowUp,
      currentChatSettings.showThoughts,
      handleConfigureFile,
      handleFileClick,
      handleLiveArtifactFollowUp,
      handleOpenHtmlPreview,
      isGemini3,
      mcpPairMap,
      messageRowClass,
      messageTurnMap,
      onContinueGeneration,
      onEditMessage,
      onFollowUpSuggestionClick,
      onFollowUpSuggestionFill,
      onForkMessage,
      onOpenSidePanel,
      onRetryMessage,
      onSwitchVariant,
      requestDeleteMessage,
      sessionTitle,
      userMessageCollapse,
      visibleMessages,
    ],
  );

  return (
    <>
      {search && <TranscriptSearchBar {...search} scroller={scrollerRef} />}
      {visibleMessages.length > 0 && (
        <div
          ref={transcriptRef}
          role="group"
          aria-label={sessionTitle || t('messageJumpToLatest')}
          className={`relative flex-1 min-h-0 bg-[var(--theme-bg-primary)] ${css.transcript}`}
        >
          <Virtuoso
            key={`transcript:${activeSessionId}`}
            ref={virtuosoRef}
            data={visibleMessages}
            defaultItemHeight={160}
            initialTopMostItemIndex={search?.index ?? initialTopMostItemIndex}
            scrollerRef={handleScrollerRef}
            atBottomStateChange={setAtBottom}
            atBottomThreshold={SCROLL_BOTTOM_THRESHOLD_PX}
            followOutput={isScrollRestored && isLoading && atBottom ? followOutput : false}
            computeItemKey={(_, message) => message.id}
            totalListHeightChanged={handleTotalListHeightChanged}
            increaseViewportBy={renderBuffer}
            minOverscanItemCount={{ top: 2, bottom: 1 }}
            className="custom-scrollbar chat-message-list-scroller"
            onScroll={handleScroll}
            components={virtuosoComponents}
            itemContent={renderMessageItem}
          />
          <MessageSelectionActions
            key={`selection:${activeSessionId}`}
            onTTS={onQuickTTS}
            containerRef={transcriptRef}
          />
          {isScrollRestored && !atBottom && (
            <button
              type="button"
              data-searching={search ? true : undefined}
              aria-label={t('messageJumpToLatest')}
              className={`${css.jumpToLatest} absolute left-1/2 z-20 min-h-11 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] px-3 text-xs font-medium text-[var(--theme-text-secondary)] shadow-sm hover:text-[var(--theme-text-primary)] ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
              style={{ bottom: chatInputHeight + 8 }}
              onClick={(event) => {
                if (event.detail === 0) scrollerRef?.focus({ preventScroll: true });
                const reduceMotion = targetWindow.matchMedia('(prefers-reduced-motion: reduce)').matches;
                if (search) closeTranscriptSearch();
                scrollToBottom(reduceMotion ? 'auto' : 'smooth');
              }}
            >
              <ArrowDown size={15} aria-hidden="true" />
              <span>{t('messageJumpToLatest')}</span>
            </button>
          )}

          <TurnNavigator
            items={turnItems}
            activeTurn={activeTurn}
            busyTurn={busyTurn}
            onNavigate={handleNavigateTurn}
            chatInputHeight={chatInputHeight}
            t={t}
          />
        </div>
      )}

      {pendingDelete && (
        <ConfirmationModal
          isOpen
          isDanger
          title={t('messageDeleteTitle')}
          message={t('messageDeleteDescription')}
          confirmLabel={t('delete')}
          onClose={() => setDeleteRequest(null)}
          onConfirm={() => onDeleteMessage(pendingDelete.messageId)}
          getReturnFocusTarget={() =>
            [pendingDelete.trigger, scrollerRef].find((element) => element?.isConnected) ??
            targetDocument.querySelector<HTMLElement>(CHAT_INPUT_TEXTAREA_SELECTOR)
          }
        />
      )}

      <MessageListModals
        previewFile={previewFile}
        closeFilePreviewModal={closeFilePreviewModal}
        handlePrevImage={handlePrevImage}
        handleNextImage={handleNextImage}
        currentImageIndex={currentImageIndex}
        imageCount={allImages.length}
        isHtmlPreviewModalOpen={isHtmlPreviewModalOpen}
        htmlPreview={htmlPreview}
        handleCloseHtmlPreview={handleCloseHtmlPreview}
        handleLiveArtifactFollowUp={canFollowUp ? handleLiveArtifactFollowUp : undefined}
        configuringFile={configuringFile}
        setConfiguringFile={setConfiguringFile}
        handleSaveFileConfig={handleSaveFileConfig}
        isGemini3={isGemini3}
        onImageClick={handleFileClick}
      />
    </>
  );
};

export const MessageList = React.memo(MessageListComponent);
