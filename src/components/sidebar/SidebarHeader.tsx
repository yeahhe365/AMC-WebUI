import React, { type RefObject } from 'react';
import { Settings } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { IconSidebarToggle } from '@/components/icons';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { isDarkThemeId } from '@/utils/theme/themeMode';
import { SIDEBAR_CLICKABLE_ICON_BUTTON_CLASS } from './sidebarStyles';

interface SidebarHeaderProps {
  onToggle: React.MouseEventHandler<HTMLButtonElement>;
  onOpenSettingsModal: () => void;
  isOpen: boolean;
  themeId: string;
  toggleRef?: RefObject<HTMLButtonElement | null>;
  /** 新标签页链接（把来源会话编码进 URL），缺省保持纯 `/`。 */
  brandHref?: string;
  /** logo 点击回调（不 preventDefault，保留新标签页打开）。 */
  onBrandClick?: () => void;
}

export const SidebarHeader: React.FC<SidebarHeaderProps> = ({
  onToggle,
  onOpenSettingsModal,
  isOpen,
  themeId,
  toggleRef,
  brandHref = '/',
  onBrandClick,
}) => {
  const { t } = useI18n();
  const sidebarToggleLabel = isOpen ? t('historySidebarClose') : t('historySidebarOpen');
  const brandLabel = t('headerNewChatNewTab');

  return (
    <div className="flex h-[52px] shrink-0 items-center gap-1 px-3 [@media(max-height:480px)]:h-11">
      <a
        href={brandHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onBrandClick}
        className={`mr-auto flex min-h-9 cursor-pointer items-center rounded-lg px-2 no-underline transition-opacity hover:opacity-80 [@media(hover:none)]:min-h-11 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
        aria-label={brandLabel}
        title={brandLabel}
      >
        <img
          src={isDarkThemeId(themeId) ? '/app-logo-dark.png' : '/app-logo.png'}
          alt="AMC WebUI"
          className="h-6 w-auto object-contain [@media(max-height:480px)]:h-5"
        />
      </a>
      <button
        type="button"
        onClick={onOpenSettingsModal}
        className={`${SIDEBAR_CLICKABLE_ICON_BUTTON_CLASS} hidden [@media(max-height:480px)]:grid [@media(hover:none)]:size-11`}
        aria-label={t('settingsTitle')}
        title={t('settingsTitle')}
      >
        <Settings size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <button
        type="button"
        ref={toggleRef}
        onClick={onToggle}
        className={`${SIDEBAR_CLICKABLE_ICON_BUTTON_CLASS} [@media(hover:none)]:size-11`}
        aria-label={sidebarToggleLabel}
        title={sidebarToggleLabel}
      >
        <IconSidebarToggle size={18} strokeWidth={2} />
      </button>
    </div>
  );
};
