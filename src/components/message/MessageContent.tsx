import React, { Suspense } from 'react';
import { type ChatMessage, type UploadedFile, type MessageAppSettings, type SideViewContent } from '@/types';
import type { OpenHtmlPreviewHandler } from '@/utils/html-preview/previewPrivilege';
import { MessageFiles } from './content/MessageFiles';
import { MessageThoughts } from './content/MessageThoughts';
import { MessageProcess } from './content/MessageProcess';
import { MessageFooter } from './content/MessageFooter';
import type { LiveArtifactFollowupPayload } from '@/utils/live-ui/liveUiFollowup';
import type { UserMessageCollapseController } from './content/userMessageCollapse';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import type { McpToolPair } from '@/utils/chat/visibility';

const LazyMessageText = lazyNamedComponent(() => import('./content/MessageText'), 'MessageText');

interface MessageContentProps {
  message: ChatMessage;
  errorRecovery?: React.ReactNode;
  onImageClick: (file: UploadedFile, messageId?: string) => void;
  onOpenHtmlPreview: OpenHtmlPreviewHandler;
  onLiveArtifactFollowUp?: (payload: LiveArtifactFollowupPayload) => void;
  showThoughts: boolean;
  baseFontSize: number;
  expandCodeBlocksByDefault: boolean;
  isMermaidRenderingEnabled: boolean;
  isGraphvizRenderingEnabled: boolean;
  onSuggestionClick?: (suggestion: string) => void;
  onSuggestionFill?: (suggestion: string) => void;
  appSettings: MessageAppSettings;
  themeId: string;
  onOpenSidePanel: (content: SideViewContent) => void;
  onConfigureFile?: (file: UploadedFile, messageId: string) => void;
  isGemini3?: boolean;
  userMessageCollapse?: UserMessageCollapseController;
  diagramLoadMode?: 'deferred' | 'eager';
  mcpPair?: McpToolPair;
  groupProcess?: boolean;
  onSwitchVariant?: (messageId: string, targetVariantIndex: number) => void;
}

export const MessageContent: React.FC<MessageContentProps> = React.memo((props) => {
  const { message, onImageClick, onConfigureFile, isGemini3 } = props;

  const hasContentOrAudio = !!(message.content || message.audioSrc);

  return (
    <>
      <MessageFiles
        files={message.files || []}
        content={message.content}
        onImageClick={onImageClick}
        onConfigureFile={onConfigureFile}
        messageId={message.id}
        isGemini3={isGemini3}
        hasContentOrAudio={hasContentOrAudio}
      />

      <MessageThoughts
        {...props}
        renderProcess={
          props.groupProcess && message.role !== 'user'
            ? (thoughts) => <MessageProcess message={message} thoughts={thoughts} mcpPair={props.mcpPair} />
            : undefined
        }
      />

      <Suspense
        fallback={
          <div data-export-pending="true" className="whitespace-pre-wrap break-words">
            {message.responseFormat !== 'live-ui' && message.content}
          </div>
        }
      >
        <LazyMessageText {...props} hasToolActivity={Boolean(props.mcpPair?.calls.length)} />
      </Suspense>

      {props.errorRecovery}

      <MessageFooter
        message={message}
        onSuggestionClick={props.onSuggestionClick}
        onSuggestionFill={props.onSuggestionFill}
        onSwitchVariant={props.onSwitchVariant}
      />
    </>
  );
});
