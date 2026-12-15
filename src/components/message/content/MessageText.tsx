import { isRetiredHtmlReply } from '@/utils/live-ui/openUiProtocol';
import React, { useEffect, useMemo, useRef } from 'react';
import { type ChatMessage, type UploadedFile, type MessageAppSettings, type SideViewContent } from '@/types';
import type { OpenHtmlPreviewHandler } from '@/utils/html-preview/previewPrivilege';
import { useI18n } from '@/contexts/I18nContext';
import { LazyMarkdownRenderer } from '@/components/message/LazyMarkdownRenderer';
import { isCodeExecutionPendingInContent } from '@/features/chat-streaming/messageStreamParts';
import { GroundedResponse } from '@/components/message/GroundedResponse';
import { extractAutoPreviewableBlock, normalizePreviewableMarkdownContent } from '@/utils/markdown';
import { fenceRetiredArtifactSource } from '@/utils/markdown/previewableNormalization';
import { useSmoothStreaming } from '@/hooks/ui/useSmoothStreaming';
import { useMessageStream } from '@/hooks/ui/useMessageStream';
import { extractRawThinkingBlocks } from '@/utils/chat/reasoning';
import type { LiveArtifactFollowupPayload } from '@/utils/live-ui/liveUiFollowup';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  getUserMessageCollapseKey,
  shouldCollapseUserMessageContent,
  USER_MESSAGE_COLLAPSED_LINE_HEIGHT,
  USER_MESSAGE_COLLAPSE_LINE_THRESHOLD,
  type UserMessageCollapseController,
} from './userMessageCollapse';
import { resolveLiveUiFontSize } from '@/utils/live-ui/liveUiFontSize';
import { parseLocateMarkers } from '@/utils/media-nav/locateMarker';
import { useChatStore } from '@/stores/chatStore';
import { linkifyTimestamps } from '@/utils/media-nav/timestampLinks';
import { linkifyPdfLocates } from '@/utils/media-nav/pdfLinks';
import { linkifyImageLocates } from '@/utils/media-nav/imageLinks';
import { selectSessionMediaFiles } from '@/utils/media-nav/sessionMediaFiles';

interface MessageTextProps {
  message: ChatMessage;
  showThoughts: boolean;
  appSettings: MessageAppSettings;
  themeId: string;
  baseFontSize: number;
  onImageClick: (file: UploadedFile, messageId?: string) => void;
  onOpenHtmlPreview: OpenHtmlPreviewHandler;
  onLiveArtifactFollowUp?: (payload: LiveArtifactFollowupPayload) => void;
  expandCodeBlocksByDefault: boolean;
  isMermaidRenderingEnabled: boolean;
  isGraphvizRenderingEnabled: boolean;
  onOpenSidePanel: (content: SideViewContent) => void;
  userMessageCollapse?: UserMessageCollapseController;
  diagramLoadMode?: 'deferred' | 'eager';
  groupProcess?: boolean;
  hasToolActivity?: boolean;
}

export const MessageText: React.FC<MessageTextProps> = ({
  message,
  showThoughts,
  appSettings,
  themeId,
  baseFontSize,
  onImageClick,
  onOpenHtmlPreview,
  onLiveArtifactFollowUp,
  expandCodeBlocksByDefault,
  isMermaidRenderingEnabled,
  isGraphvizRenderingEnabled,
  onOpenSidePanel,
  userMessageCollapse,
  diagramLoadMode,
  groupProcess,
  hasToolActivity,
}) => {
  const { t } = useI18n();
  const { content, audioSrc, groundingMetadata, urlContextMetadata, thoughts } = message;
  const isLoading = message.isLoading ?? false;

  const { streamContent, streamThoughts } = useMessageStream(message.id, isLoading && message.role === 'model');

  const fullStreamingText = streamContent ? `${content || ''}${streamContent}` : content;
  // 流式期间本组件每帧重渲染，extraction 对全文跑正则，必须 memo；
  // 字符串相等时 React 保留上一次结果，避免每帧重复解析。
  const rawThinkingExtraction = useMemo(() => extractRawThinkingBlocks(fullStreamingText), [fullStreamingText]);
  const allowOpenUi = message.role === 'model' && message.responseFormat === 'live-ui';
  const isRetiredArtifact = message.role === 'model' && isRetiredHtmlReply(message.responseFormat);

  const effectiveContent = useMemo(() => {
    const text = rawThinkingExtraction.content;
    // Plain replies need neither attachment lookup nor Markdown segmentation.
    if (message.role !== 'model' || !/(?:\d:\d{2}|-locate)/i.test(text)) return text;

    const markers = parseLocateMarkers(text);
    const { videos, audios, pdfs, images } = selectSessionMediaFiles(useChatStore.getState());
    const hasTimedMedia = videos.length || audios.length || markers.videoLocates.length || markers.audioLocates.length;
    const hasPdf = pdfs.length || markers.pdfLocates.length;
    const hasImage = images.length || markers.imageLocates.length;
    if (!hasTimedMedia && !hasPdf && !hasImage) {
      return markers.cleanContent;
    }
    let result = text;
    if (hasPdf) result = linkifyPdfLocates(result);
    if (hasImage) result = linkifyImageLocates(result);
    return hasTimedMedia ? linkifyTimestamps(result) : result;
  }, [message.role, rawThinkingExtraction.content]);
  const hasThoughts = Boolean(thoughts || streamThoughts || rawThinkingExtraction.thoughts);

  const shouldSmooth = isLoading && message.role === 'model';
  const displayedContent = useSmoothStreaming(effectiveContent, shouldSmooth);

  const markdownContent = useMemo(
    () =>
      isRetiredArtifact && displayedContent
        ? fenceRetiredArtifactSource(displayedContent)
        : normalizePreviewableMarkdownContent(displayedContent, { isStreaming: shouldSmooth }),
    [displayedContent, isRetiredArtifact, shouldSmooth],
  );
  // The sandbox round-trip has no tokens to show while Google executes, so the
  // code-exec card would sit silently. The content itself carries the signal:
  // an executableCode block with no following tool-result block means the
  // sandbox is still running (streaming only — completed messages resolve it).
  const hasPendingCodeExecution = useMemo(
    () => isLoading && message.role === 'model' && isCodeExecutionPendingInContent(markdownContent),
    [markdownContent, isLoading, message.role],
  );
  const shouldOfferUserMessageCollapse =
    Boolean(userMessageCollapse) &&
    message.role === 'user' &&
    !isLoading &&
    shouldCollapseUserMessageContent(displayedContent);
  const userMessageCollapseKey = getUserMessageCollapseKey(message.id, displayedContent);
  const isUserMessageExpanded = userMessageCollapse?.expandedUserMessageKeys.has(userMessageCollapseKey) ?? false;
  const isUserMessageCollapsed = shouldOfferUserMessageCollapse && !isUserMessageExpanded;
  const userMessageCollapseRegionId = `${message.id}-message-text`;
  const collapsedMaxHeight = baseFontSize * USER_MESSAGE_COLLAPSED_LINE_HEIGHT * USER_MESSAGE_COLLAPSE_LINE_THRESHOLD;
  const liveArtifactFontSize = resolveLiveUiFontSize(appSettings);

  const prevIsLoadingRef = useRef(isLoading);
  useEffect(() => {
    let previewTimeout: number | null = null;

    if (prevIsLoadingRef.current && !isLoading) {
      if (appSettings.autoOpenHtmlPreview && message.role === 'model' && markdownContent) {
        // Strict auto-open path: only explicit html/svg fences or an unlabeled
        // full HTML/SVG document trigger the preview, so code labeled
        // python/css/text never opens the preview by content sniffing.
        const previewableBlock = extractAutoPreviewableBlock(markdownContent);
        if (previewableBlock) {
          previewTimeout = window.setTimeout(() => {
            onOpenHtmlPreview(previewableBlock.content, {
              initialTrueFullscreen: false,
              privilege: 'unrestricted',
            });
          }, 100);
        }
      }
    }
    prevIsLoadingRef.current = isLoading;

    return () => {
      if (previewTimeout !== null) {
        clearTimeout(previewTimeout);
      }
    };
  }, [isLoading, appSettings.autoOpenHtmlPreview, markdownContent, message.role, onOpenHtmlPreview]);

  // Avoid showing the primary spinner when content, audio, or MessageThoughts already covers the loading state.
  const showPrimaryThinkingIndicator =
    isLoading && !effectiveContent && !audioSrc && !hasToolActivity && (!showThoughts || !hasThoughts);

  return (
    <>
      {showPrimaryThinkingIndicator && (
        <div className="flex items-center text-sm text-[var(--theme-bg-model-message-text)] py-1 px-1 opacity-80 animate-pulse">
          <span className="font-medium">{t('thinkingText')}</span>
        </div>
      )}

      {groundingMetadata || urlContextMetadata ? (
        <GroundedResponse
          messageId={message.id}
          text={isRetiredArtifact ? markdownContent : displayedContent || ''}
          metadata={groundingMetadata}
          urlContextMetadata={urlContextMetadata}
          isLoading={isLoading}
          onOpenHtmlPreview={onOpenHtmlPreview}
          expandCodeBlocksByDefault={expandCodeBlocksByDefault}
          onImageClick={onImageClick}
          onLiveArtifactFollowUp={onLiveArtifactFollowUp}
          isMermaidRenderingEnabled={isMermaidRenderingEnabled}
          isGraphvizRenderingEnabled={isGraphvizRenderingEnabled}
          themeId={themeId}
          onOpenSidePanel={onOpenSidePanel}
          files={message.files}
          liveArtifactFontSize={liveArtifactFontSize}
          allowOpenUi={allowOpenUi}
          showGroundingDetails={!groupProcess || message.role === 'user'}
        />
      ) : effectiveContent ? (
        <div data-user-message-collapsed={shouldOfferUserMessageCollapse ? String(isUserMessageCollapsed) : undefined}>
          <div
            id={userMessageCollapseRegionId}
            className={isUserMessageCollapsed ? 'overflow-hidden' : undefined}
            style={isUserMessageCollapsed ? { maxHeight: `${collapsedMaxHeight}px` } : undefined}
          >
            <div className={`markdown-body ${isLoading ? 'is-loading' : ''}`} style={{ fontSize: `${baseFontSize}px` }}>
              <LazyMarkdownRenderer
                messageId={message.id}
                content={markdownContent}
                contentPreNormalized={true}
                isLoading={isLoading}
                onImageClick={onImageClick}
                onOpenHtmlPreview={onOpenHtmlPreview}
                onLiveArtifactFollowUp={onLiveArtifactFollowUp}
                expandCodeBlocksByDefault={expandCodeBlocksByDefault}
                isMermaidRenderingEnabled={isMermaidRenderingEnabled}
                isGraphvizRenderingEnabled={isGraphvizRenderingEnabled}
                allowHtml={true}
                hasPendingCodeExecution={hasPendingCodeExecution}
                themeId={themeId}
                onOpenSidePanel={onOpenSidePanel}
                hideThinkingInContext={appSettings.hideThinkingInContext}
                files={message.files}
                liveArtifactFontSize={liveArtifactFontSize}
                allowOpenUi={allowOpenUi}
                diagramLoadMode={diagramLoadMode}
              />
            </div>
          </div>

          {shouldOfferUserMessageCollapse && (
            <button
              type="button"
              aria-controls={userMessageCollapseRegionId}
              aria-expanded={isUserMessageExpanded}
              aria-label={isUserMessageExpanded ? t('collapse') : t('expand')}
              className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-current opacity-80 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40"
              onClick={() => userMessageCollapse?.onToggleUserMessageExpanded(userMessageCollapseKey)}
            >
              {isUserMessageExpanded ? t('collapse') : t('expand')}
              {isUserMessageExpanded ? (
                <ChevronUp size={15} strokeWidth={2} />
              ) : (
                <ChevronDown size={15} strokeWidth={2} />
              )}
            </button>
          )}
        </div>
      ) : null}
    </>
  );
};
