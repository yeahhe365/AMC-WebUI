import { isRetiredHtmlReply } from '@/utils/live-ui/openUiProtocol';
import React, { useRef, useState } from 'react';
import { APP_ASSISTANT_AVATAR_URL } from '@/constants/assets';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import { User, AlertTriangle, Download, Trash2, RefreshCw, Pencil, CirclePlay, MoreHorizontal } from 'lucide-react';
import { type ChatMessage } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { MessageExportDialog } from './buttons/export/MessageExportDialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/shared/DropdownMenu';
import { MessageCopyButton } from './buttons/MessageCopyButton';
import { useResponsiveValue } from '@/hooks/ui/useDevice';
import { useWindowContext } from '@/contexts/WindowContext';
import { IconBranch } from '@/components/icons';
import { stripLocateMarkers } from '@/utils/media-nav/locateMarker';
import { getGeminiSpecializedMode } from '@/utils/model/geminiSpecializedMode';
import { getModelCapabilities } from '@/utils/model/modelCapabilities';
import { useChatStore } from '@/stores/chatStore';
import css from './Message.module.css';

const AvatarWrapper: React.FC<{
  children: React.ReactNode;
  onClick: () => void;
  showEditOverlay: boolean;
  label: string;
}> = ({ children, onClick, showEditOverlay, label }) => (
  <button
    type="button"
    className={`relative group/avatar inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-transparent p-0 border-0 sm:pointer-fine:size-8 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
    onClick={onClick}
    aria-label={label}
    title={label}
  >
    {children}
    {showEditOverlay && (
      <div className="absolute inset-0 bg-black/60 dark:bg-black/50 rounded-full hidden group-hover/avatar:flex items-center justify-center backdrop-blur-[1px] transition-all animate-in fade-in duration-200">
        <Pencil size={12} className="text-white" strokeWidth={2.5} />
      </div>
    )}
  </button>
);

const UserIcon: React.FC = () => {
  const size = useResponsiveValue(24, 29);
  return <User size={size} className="text-[var(--theme-icon-user)] flex-shrink-0" strokeWidth={2} />;
};

const BotIcon: React.FC<{ alt: string }> = ({ alt }) => {
  const size = useResponsiveValue(24, 29);
  return (
    <img src={APP_ASSISTANT_AVATAR_URL} alt={alt} width={size} height={size} className="flex-shrink-0 object-contain" />
  );
};

const ErrorMsgIcon: React.FC = () => {
  const size = useResponsiveValue(24, 29);
  return <AlertTriangle size={size} className="text-[var(--theme-icon-error)] flex-shrink-0" strokeWidth={2} />;
};

interface MessageActionsProps {
  message: ChatMessage;
  sessionTitle: string;
  messageIndex: number;
  isGrouped: boolean;
  onEditMessage: (messageId: string, mode: 'update' | 'resend') => void;
  onDeleteMessage: (messageId: string, trigger: HTMLButtonElement | null) => void;
  onRetryMessage: (messageId: string) => void;
  onContinueGeneration: (messageId: string) => void;
  onForkMessage: (messageId: string) => void;
  themeId: string;
}

export const MessageActions: React.FC<MessageActionsProps> = ({
  message,
  sessionTitle,
  messageIndex,
  isGrouped,
  onEditMessage,
  onDeleteMessage,
  onRetryMessage,
  onContinueGeneration,
  onForkMessage,
  themeId,
}) => {
  const { t } = useI18n();
  const { document: targetDocument } = useWindowContext();
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const isOpeningDialogRef = useRef(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const hasRetry = message.role === 'model' || message.role === 'error';
  const showRetryButton = hasRetry && (message.isLoading || message.role === 'error');
  const textToCopy = message.content ? stripLocateMarkers(message.content) : '';
  const canExport = Boolean(message.content && message.role === 'model' && !message.audioSrc);
  const activeModelId = useChatStore((state) => {
    const activeSession = state.savedSessions.find((session) => session.id === state.activeSessionId);
    return activeSession?.settings?.modelId;
  });
  const capabilities = activeModelId ? getModelCapabilities(activeModelId) : undefined;
  const isSpecialMediaModel =
    capabilities?.isTtsModel ||
    capabilities?.isImageGenerationModel ||
    capabilities?.isTranscribeModel ||
    capabilities?.isMusicGenerationModel ||
    (activeModelId && getGeminiSpecializedMode(activeModelId));
  const hasTextContent = Boolean(message.content && message.content.trim());
  const showContinueGenerationAction =
    message.role === 'model' &&
    !message.isLoading &&
    !isSpecialMediaModel &&
    hasTextContent &&
    !message.audioSrc &&
    !isRetiredHtmlReply(message.responseFormat);

  const handleRetryClick = async () => {
    if (isRetrying) return;
    setIsRetrying(true);
    try {
      await onRetryMessage(message.id);
    } finally {
      setIsRetrying(false);
    }
  };

  const actionButtonClass =
    'inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] data-[state=open]:bg-[var(--theme-bg-tertiary)] sm:pointer-fine:size-8';
  const retryLabel = message.isLoading ? t('retryAndStopButtonTitle') : t('retryButtonTitle');

  return (
    <div
      className={`${css.actionRail} sticky top-2 z-20 flex w-10 shrink-0 flex-col items-center self-start sm:top-4 ${message.role !== 'user' ? 'order-first' : ''}`}
    >
      <div className={`${css.avatar} h-7 sm:h-8 flex items-center justify-center`}>
        {!isGrouped && (
          <>
            {message.role === 'user' && (
              <AvatarWrapper
                onClick={() => onEditMessage(message.id, 'update')}
                showEditOverlay={true}
                label={t('editMessageSaveOnly')}
              >
                <UserIcon />
              </AvatarWrapper>
            )}
            {message.role === 'model' && (
              <AvatarWrapper
                onClick={() => onEditMessage(message.id, 'update')}
                showEditOverlay={true}
                label={t('edit')}
              >
                <BotIcon alt={t('assistantAvatarAlt')} />
              </AvatarWrapper>
            )}
            {message.role === 'error' && <ErrorMsgIcon />}
          </>
        )}
      </div>

      <div className={`${css.quickActions} message-actions mt-1 flex flex-col items-center empty:hidden`}>
        {showRetryButton && (
          <button
            type="button"
            onClick={handleRetryClick}
            disabled={isRetrying}
            title={retryLabel}
            aria-label={retryLabel}
            className={actionButtonClass}
          >
            <RefreshCw size={17} strokeWidth={2} className={isRetrying ? 'animate-spin' : ''} />
          </button>
        )}

        {textToCopy && !message.isLoading && (
          <MessageCopyButton textToCopy={textToCopy} className={actionButtonClass} iconSize={17} />
        )}

        {!message.isLoading && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                ref={menuTriggerRef}
                type="button"
                title={t('messageMoreActions')}
                aria-label={t('messageMoreActions')}
                className={actionButtonClass}
              >
                <MoreHorizontal size={19} strokeWidth={2} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              portalContainer={targetDocument.body}
              side={message.role === 'user' ? 'left' : 'right'}
              align="start"
              className="max-h-[var(--radix-dropdown-menu-content-available-height,75dvh)] overflow-y-auto overscroll-contain"
              onCloseAutoFocus={(event) => {
                if (isOpeningDialogRef.current) {
                  event.preventDefault();
                  isOpeningDialogRef.current = false;
                }
              }}
            >
              {hasRetry && !showRetryButton && (
                <DropdownMenuItem className="min-h-10" disabled={isRetrying} onSelect={handleRetryClick}>
                  <RefreshCw size={16} /> {retryLabel}
                </DropdownMenuItem>
              )}
              {showContinueGenerationAction && (
                <DropdownMenuItem className="min-h-10" onSelect={() => onContinueGeneration(message.id)}>
                  <CirclePlay size={16} /> {t('continueGenerationTitle')}
                </DropdownMenuItem>
              )}
              {message.role !== 'error' && (
                <DropdownMenuItem
                  className="min-h-10"
                  onSelect={() => onEditMessage(message.id, message.role === 'user' ? 'resend' : 'update')}
                >
                  <Pencil size={16} /> {t(message.role === 'user' ? 'editMessageRegenerate' : 'edit')}
                </DropdownMenuItem>
              )}
              {message.role === 'model' && (
                <DropdownMenuItem className="min-h-10" onSelect={() => onForkMessage(message.id)}>
                  <IconBranch size={16} /> {t('forkMessageTitle')}
                </DropdownMenuItem>
              )}
              {canExport && (
                <DropdownMenuItem
                  className="min-h-10"
                  onSelect={() => {
                    isOpeningDialogRef.current = true;
                    setIsExportOpen(true);
                  }}
                >
                  <Download size={16} /> {t('export')}
                </DropdownMenuItem>
              )}
              {message.role !== 'error' && <DropdownMenuSeparator />}
              <DropdownMenuItem
                className="min-h-10"
                variant="danger"
                onSelect={() => {
                  isOpeningDialogRef.current = true;
                  onDeleteMessage(message.id, menuTriggerRef.current);
                }}
              >
                <Trash2 size={16} /> {t('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {isExportOpen && canExport && (
        <MessageExportDialog
          message={message}
          sessionTitle={sessionTitle}
          messageIndex={messageIndex}
          themeId={themeId}
          returnFocusRef={menuTriggerRef}
          onClose={() => setIsExportOpen(false)}
        />
      )}
    </div>
  );
};
