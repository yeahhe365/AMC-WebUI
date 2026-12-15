import React, { useRef, useEffect, useLayoutEffect, useState } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { type PreloadedMessage } from '@/types';
import { User, Bot, ArrowUp, ArrowDown, Edit3, Trash2, MessageSquare } from 'lucide-react';
import {
  SMALL_ICON_BUTTON_CLASS,
  SMALL_ICON_DANGER_BUTTON_CLASS,
  SETTINGS_TOUCH_ICON_TARGET_CLASS,
} from '@/constants/buttonClasses';
import { useSettingsStore } from '@/stores/settingsStore';
import { isShortcutPressed } from '@/utils/platform/keyboardShortcuts';

interface ScenarioMessageListProps {
  messages: PreloadedMessage[];
  editingMessageId: string | null;
  setEditingMessageId: (id: string | null) => void;
  onUpdateMessage: (id: string, content: string) => void;
  onDeleteMessage: (id: string) => void;
  onMoveMessage: (index: number, direction: -1 | 1) => void;
  readOnly: boolean;
}

export const ScenarioMessageList: React.FC<ScenarioMessageListProps> = ({
  messages,
  editingMessageId,
  setEditingMessageId,
  onUpdateMessage,
  onDeleteMessage,
  onMoveMessage,
  readOnly,
}) => {
  const { t } = useI18n();
  const appSettings = useSettingsStore((state) => state.appSettings);
  const listRef = useRef<HTMLDivElement>(null);
  const editButtonRef = useRef<HTMLButtonElement | null>(null);
  const [draft, setDraft] = useState('');
  const hasMessages = messages.length > 0;

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  useLayoutEffect(() => {
    if (editingMessageId !== null) return;
    editButtonRef.current?.focus();
    editButtonRef.current = null;
  }, [editingMessageId]);

  const handleUpdate = (id: string) => {
    if (!draft.trim()) return;
    onUpdateMessage(id, draft);
  };

  const handleCancelEdit = () => {
    setEditingMessageId(null);
    setDraft('');
  };

  return (
    <div
      ref={listRef}
      className={`custom-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:space-y-6 sm:p-6 [@media(max-height:480px)]:min-h-14 [@media(max-height:480px)]:p-2.5 ${
        hasMessages ? '' : '[@media(max-height:360px)]:hidden'
      }`}
    >
      {!hasMessages ? (
        <div className="flex min-h-full flex-col items-center justify-center text-center text-[var(--theme-text-secondary)]">
          <div className="mb-4 rounded-full bg-[var(--theme-bg-secondary)] p-4 [@media(max-height:480px)]:hidden">
            <MessageSquare size={32} className="text-[var(--theme-text-tertiary)]" />
          </div>
          <p className="text-sm font-medium">{t('scenariosEditorNoMessages')}</p>
          <p className="text-xs mt-1">{t('scenariosEditorNoMessagesHint')}</p>
        </div>
      ) : (
        messages.map((message, index) => {
          const isEditing = editingMessageId === message.id;
          const isUser = message.role === 'user';

          return (
            <div
              key={message.id}
              className={`group flex gap-3 sm:gap-4 ${isUser ? 'flex-row-reverse' : 'flex-row'} animate-in fade-in slide-in-from-bottom-2 duration-200`}
            >
              <div
                className={`
                                flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shadow-sm mt-1 border
                                ${
                                  isUser
                                    ? 'bg-[var(--theme-bg-user-message)] text-[var(--theme-bg-user-message-text)] border-transparent'
                                    : 'bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] border-[var(--theme-border-secondary)]'
                                }
                            `}
              >
                {isUser ? <User size={14} strokeWidth={2.5} /> : <Bot size={14} strokeWidth={2.5} />}
              </div>

              <div
                className={`relative flex min-w-0 flex-col gap-1 ${isEditing ? 'flex-1' : 'max-w-[85%] sm:max-w-[75%]'}`}
              >
                <div
                  className={`
                                    rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 text-sm shadow-sm whitespace-pre-wrap wrap-anywhere border transition-all
                                    ${isEditing ? '' : 'w-fit max-w-full'} ${isUser && !isEditing ? 'self-end' : ''}
                                    ${
                                      isUser
                                        ? 'bg-[var(--theme-bg-user-message)] text-[var(--theme-bg-user-message-text)] border-[var(--theme-border-secondary)]/40'
                                        : 'bg-[var(--theme-bg-input)] border-[var(--theme-border-secondary)] text-[var(--theme-text-primary)] rounded-tl-sm hover:border-[var(--theme-border-focus)]'
                                    }
                                `}
                >
                  {isEditing ? (
                    <div className="flex min-w-0 flex-col gap-2">
                      <textarea
                        aria-label={t('edit')}
                        className="w-full bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)] border border-[var(--theme-border-focus)] rounded-md p-3 text-inherit outline-none resize-y focus:ring-2 focus:ring-[var(--theme-border-focus)]/20"
                        value={draft}
                        autoFocus
                        rows={4}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.nativeEvent.isComposing) return;
                          if (isShortcutPressed(event, 'global.saveConfirm', appSettings)) {
                            event.preventDefault();
                            handleUpdate(message.id);
                          } else if (event.key === 'Escape') {
                            event.preventDefault();
                            handleCancelEdit();
                          }
                        }}
                      />
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          onClick={handleCancelEdit}
                          className="px-2.5 py-1 text-xs font-medium text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] rounded-md transition-colors"
                        >
                          {t('scenariosEditorCancelButton')}
                        </button>
                        <button
                          onClick={() => handleUpdate(message.id)}
                          disabled={!draft.trim()}
                          className="px-2.5 py-1 text-xs font-semibold bg-[var(--theme-bg-accent)] text-[var(--theme-text-accent)] rounded-md transition-colors hover:bg-[var(--theme-bg-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {t('scenariosEditorUpdateButton')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="leading-relaxed">{message.content}</div>
                  )}
                </div>

                {!readOnly && (
                  <div
                    hidden={editingMessageId !== null}
                    className={`
                                        order-first flex max-w-full flex-wrap items-center gap-1 ${isUser ? 'right-0 self-end' : 'left-0 self-start'}
                                        [@media(hover:hover)]:absolute [@media(hover:hover)]:-top-3 [@media(hover:hover)]:max-w-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:pointer-events-none
                                        group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto transition-opacity duration-200
                                        bg-[var(--theme-bg-primary)] border border-[var(--theme-border-secondary)] shadow-sm rounded-full px-1.5 py-1 z-10
                                    `}
                  >
                    <button
                      onClick={() => onMoveMessage(index, -1)}
                      aria-label={t('scenariosEditorMoveUp')}
                      disabled={index === 0}
                      className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} rounded-full disabled:opacity-30`}
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      onClick={() => onMoveMessage(index, 1)}
                      aria-label={t('scenariosEditorMoveDown')}
                      disabled={index === messages.length - 1}
                      className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} rounded-full disabled:opacity-30`}
                    >
                      <ArrowDown size={12} />
                    </button>
                    <div className="w-px h-3 bg-[var(--theme-border-secondary)] mx-0.5"></div>
                    <button
                      onClick={(event) => {
                        editButtonRef.current = event.currentTarget;
                        setDraft(message.content);
                        setEditingMessageId(message.id);
                      }}
                      aria-label={t('edit')}
                      className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} rounded-full hover:text-[var(--theme-text-link)]`}
                    >
                      <Edit3 size={12} />
                    </button>
                    <button
                      onClick={() => onDeleteMessage(message.id)}
                      aria-label={t('delete')}
                      className={`${SMALL_ICON_DANGER_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} rounded-full`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
