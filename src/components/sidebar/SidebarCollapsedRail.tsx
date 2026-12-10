import React from 'react';
import { Library, Plus, Search, Settings } from 'lucide-react';
import { IconSidebarToggle } from '@/components/icons';
import { useI18n } from '@/contexts/I18nContext';
import { CollapsedRecentChatsButton } from './CollapsedRecentChatsButton';
import { SIDEBAR_CLICKABLE_ICON_BUTTON_CLASS, SIDEBAR_ICON_LINK_BUTTON_CLASS } from './sidebarStyles';
import type { SavedChatSession } from '@/types';

const MiniSidebarButton: React.FC<{
  onClick: (event: React.MouseEvent) => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
  icon: React.ElementType;
  title: string;
  href?: string;
  isCurrent?: boolean;
}> = ({ onClick, buttonRef, icon: Icon, title, href, isCurrent }) => {
  if (href) {
    return (
      <a
        href={href}
        onClick={(event) => {
          event.stopPropagation();
          if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
            event.preventDefault();
            onClick(event);
          }
        }}
        className={`${SIDEBAR_ICON_LINK_BUTTON_CLASS} aria-[current=page]:bg-[var(--theme-bg-tertiary)] aria-[current=page]:text-[var(--theme-text-primary)]`}
        title={title}
        aria-label={title}
        aria-current={isCurrent ? 'page' : undefined}
      >
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
      </a>
    );
  }
  return (
    <button
      type="button"
      ref={buttonRef}
      onClick={(event) => {
        event.stopPropagation();
        onClick(event);
      }}
      className={SIDEBAR_CLICKABLE_ICON_BUTTON_CLASS}
      title={title}
      aria-label={title}
    >
      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
};

export interface SidebarCollapsedRailProps {
  onToggle: (event: React.MouseEvent) => void;
  toggleRef?: React.Ref<HTMLButtonElement>;
  isVisible?: boolean;
  onNewChat: () => void;
  newChatShortcut: string;
  brandHref?: string;
  activeView: string;
  setActiveView: (view: 'chat' | 'library') => void;
  onMiniSearchClick: () => void;
  searchChatsShortcut: string;
  sessions: SavedChatSession[];
  activeSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  onOpenSettingsModal: () => void;
}

export const SidebarCollapsedRail: React.FC<SidebarCollapsedRailProps> = ({
  onToggle,
  toggleRef,
  isVisible = true,
  onNewChat,
  newChatShortcut,
  brandHref = '/',
  activeView,
  setActiveView,
  onMiniSearchClick,
  searchChatsShortcut,
  sessions,
  activeSessionId,
  onSelectSession,
  onOpenSettingsModal,
}) => {
  const { t } = useI18n();
  const searchTitle = t('historySearchButton') + (searchChatsShortcut ? ` (${searchChatsShortcut})` : '');

  return (
    <>
      <MiniSidebarButton
        onClick={onToggle}
        buttonRef={toggleRef}
        icon={IconSidebarToggle}
        title={t('historySidebarOpen')}
      />
      <MiniSidebarButton
        href={brandHref}
        onClick={onNewChat}
        icon={Plus}
        title={t('newChat') + (newChatShortcut ? ` (${newChatShortcut})` : '')}
      />
      <MiniSidebarButton
        href="/library"
        onClick={() => setActiveView('library')}
        icon={Library}
        title={t('libraryTitle')}
        isCurrent={activeView === 'library'}
      />
      <MiniSidebarButton onClick={onMiniSearchClick} icon={Search} title={searchTitle} />
      <CollapsedRecentChatsButton
        enabled={isVisible}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={onSelectSession}
      />

      <div className="mt-auto flex w-full flex-col items-center pt-2">
        <MiniSidebarButton onClick={onOpenSettingsModal} icon={Settings} title={t('settingsTitle')} />
      </div>
    </>
  );
};
