import React from 'react';
import { Wand2, PictureInPicture, PictureInPicture2 } from 'lucide-react';

import { IconNewChat, IconSidebarToggle, IconScenarios } from '@/components/icons';
import { useI18n } from '@/contexts/I18nContext';
import { getCachedModelCapabilities } from '@/stores/modelCapabilitiesStore';
import { type ModelOption, type ChatProviderId } from '@/types';
import { HISTORY_SIDEBAR_ID } from '@/constants/layout';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';

import { HeaderModelSelector } from './HeaderModelSelector';

interface HeaderProps {
  onNewChat: () => void;
  /** 新聊天链接（携带 ?from 来源会话）；Cmd/Ctrl+点击以新标签页打开时继承设置。 */
  newChatHref: string;
  onOpenScenariosModal: () => void;
  onToggleHistorySidebar: () => void;
  isLoading: boolean;
  currentModelName: string;
  availableModels: ModelOption[];
  selectedModelId: string;
  selectedProviderId?: ChatProviderId;
  onSelectModel: (modelId: string, providerId?: ChatProviderId) => void;
  isSwitchingModel: boolean;
  isHistorySidebarOpen: boolean;
  onLoadLiveArtifactsPrompt: () => void;
  isLiveArtifactsPromptActive: boolean;
  isPipSupported: boolean;
  isPipActive: boolean;
  onTogglePip: () => void;
  themeId: string;
  newChatShortcut: string;
  pipShortcut: string;
}

export const Header: React.FC<HeaderProps> = ({
  onNewChat,
  newChatHref,
  onOpenScenariosModal,
  onToggleHistorySidebar,
  isLoading,
  currentModelName,
  availableModels,
  selectedModelId,
  selectedProviderId,
  onSelectModel,
  isSwitchingModel,
  isHistorySidebarOpen,
  onLoadLiveArtifactsPrompt,
  isLiveArtifactsPromptActive,
  isPipSupported,
  isPipActive,
  onTogglePip,
  themeId: _themeId,
  newChatShortcut,
  pipShortcut,
}) => {
  const { t } = useI18n();
  const headerButtonBase = `w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-xl transition-all duration-150 ease-[var(--ease-out-expo)] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--theme-bg-primary)] focus-visible:ring-[var(--theme-border-focus)] ${SETTINGS_TOUCH_ICON_TARGET_CLASS}`;
  const headerButtonInactive =
    'bg-transparent text-[var(--theme-icon-settings)] hover:bg-[var(--theme-bg-tertiary)]/70 hover:text-[var(--theme-text-primary)] active:scale-95';
  const headerButtonActive =
    'text-[var(--theme-text-link)] bg-[var(--theme-bg-accent)]/10 hover:bg-[var(--theme-bg-accent)]/20';

  const isWandActive = isLiveArtifactsPromptActive;
  const liveArtifactsPromptAriaLabel = t(
    isWandActive ? 'liveArtifactsPromptActiveAria' : 'liveArtifactsPromptInactiveAria',
  );
  const liveArtifactsPromptTitle = isWandActive
    ? t('liveArtifactsPromptActiveTitle')
    : t('liveArtifactsPromptInactiveTitle');

  const iconSize = 18;
  const strokeWidth = 2;

  const { permissions } = getCachedModelCapabilities(selectedModelId || '');

  // Only show Live Artifacts for standard chat models (not specialized audio/image models).
  const showTextTools = permissions.canGenerateSuggestions;

  return (
    // Above message actions (z-20) and composer (z-30), below the mobile sidebar backdrop (z-40).
    <header className="bg-[var(--theme-bg-primary)] px-2 py-[0.4rem] sm:px-3 sm:py-[0.52rem] flex items-center justify-between gap-2 sm:gap-3 flex-shrink-0 relative z-[35]">
      <div className="flex flex-1 items-center gap-1 sm:gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleHistorySidebar}
          className={`${headerButtonBase} ${headerButtonInactive} lg:hidden`}
          aria-controls={HISTORY_SIDEBAR_ID}
          aria-expanded={isHistorySidebarOpen}
          aria-label={isHistorySidebarOpen ? t('historySidebarClose') : t('historySidebarOpen')}
          title={isHistorySidebarOpen ? t('historySidebarCloseShort') : t('historySidebarOpenShort')}
        >
          <IconSidebarToggle size={iconSize} strokeWidth={strokeWidth} />
        </button>

        <HeaderModelSelector
          currentModelName={currentModelName}
          availableModels={availableModels}
          selectedModelId={selectedModelId}
          selectedProviderId={selectedProviderId}
          onSelectModel={onSelectModel}
          isSwitchingModel={isSwitchingModel}
          isLoading={isLoading}
        />
      </div>

      <div className="flex items-center gap-1 sm:gap-2.5 justify-end flex-shrink-0">
        {showTextTools && (
          <button
            type="button"
            onClick={onLoadLiveArtifactsPrompt}
            disabled={isLoading}
            className={`${headerButtonBase} ${isWandActive ? headerButtonActive : headerButtonInactive}`}
            aria-pressed={isWandActive}
            aria-label={liveArtifactsPromptAriaLabel}
            title={liveArtifactsPromptTitle}
          >
            <Wand2 size={iconSize} strokeWidth={strokeWidth} />
          </button>
        )}

        <button
          onClick={onOpenScenariosModal}
          className={`${headerButtonBase} ${headerButtonInactive} max-[400px]:hidden`}
          aria-label={t('scenariosManageAria')}
          title={t('scenariosManageTitle')}
        >
          <IconScenarios size={iconSize} strokeWidth={strokeWidth} />
        </button>

        {isPipSupported && (
          <button
            onClick={onTogglePip}
            className={`${headerButtonBase} ${headerButtonInactive} max-[400px]:hidden`}
            aria-label={isPipActive ? t('pipExit') : t('pipEnter')}
            title={(isPipActive ? t('pipExit') : t('pipEnter')) + (pipShortcut ? ` (${pipShortcut})` : '')}
          >
            {isPipActive ? (
              <PictureInPicture2 size={iconSize} strokeWidth={strokeWidth} />
            ) : (
              <PictureInPicture size={iconSize} strokeWidth={strokeWidth} />
            )}
          </button>
        )}

        <a
          href={newChatHref}
          onClick={(event) => {
            if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
              event.preventDefault();
              onNewChat();
            }
          }}
          className={`${headerButtonBase} ${headerButtonInactive} lg:hidden no-underline`}
          aria-label={t('headerNewChatAria')}
          title={t('newChat') + (newChatShortcut ? ` (${newChatShortcut})` : '')}
        >
          <IconNewChat size={iconSize} strokeWidth={strokeWidth} />
        </a>
      </div>
    </header>
  );
};
