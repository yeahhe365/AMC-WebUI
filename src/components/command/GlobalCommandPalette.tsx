import React, { useMemo } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { useChatStore } from '@/stores/chatStore';
import { defaultFilter, useCommandState } from 'cmdk';
import { useSettingsStore } from '@/stores/settingsStore';
import { useHistoryPrivacyStore } from '@/stores/historyPrivacyStore';
import { HiddenSessionTitle } from '@/components/sidebar/HiddenSessionTitle';
import { getModelIcon } from '@/components/shared/ModelIcon';
import { GEMINI_PROVIDER_ID, type ChatProviderId, type ChatSettings, type ModelOption } from '@/types';
import { resolveChatApiRoute } from '@/utils/chat/chatApiRoute';
import { sortModels } from '@/utils/model/modelSorting';
import { getShortcutDisplay } from '@/utils/platform/keyboardShortcuts';
import { useMultimodalSearchStore } from '@/stores/multimodalSearchStore';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { sortSessionsByRecency } from './sessionRecency';
import { toast } from 'sonner';
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
} from '@/components/shared/Command';
import {
  Plus,
  MessageSquare,
  Download,
  Pin,
  Trash2,
  Globe,
  Brain,
  Code2,
  MapPinned,
  Link as LinkIcon,
  Settings,
  FolderKanban,
  BarChart2,
  Check,
  Sparkles,
  Library,
} from 'lucide-react';

export interface GlobalCommandPaletteProps {
  availableModels: ModelOption[];
  currentChatSettings: ChatSettings;
  modelSwitchDisabled?: boolean;
  onSelectModel: (modelId: string, providerId: ChatProviderId) => void;
  onNewChat?: () => void;
  onSelectSession: (sessionId: string) => void;
  onOpenExportModal?: () => void;
  onClearCurrentChat?: () => void;
}

// Rank the full catalog before limiting the number of mounted command rows.
function bestMatches<T>(items: T[], query: string, score: (item: T) => number): T[] {
  if (!query) return items.slice(0, 8);
  return items
    .map((item) => ({ item, score: score(item) }))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((match) => match.item);
}

const modelValue = (model: ModelOption) =>
  `model ${model.providerId ?? GEMINI_PROVIDER_ID} ${model.id} ${model.name} ${model.connectionName ?? ''}`;

const SessionAndModelCommands = ({
  availableModels,
  currentChatSettings,
  modelSwitchDisabled,
  onSelectModel,
  onSelectSession,
}: GlobalCommandPaletteProps) => {
  const { t } = useI18n();
  const search = useCommandState((state) => state.search);
  const savedSessions = useChatStore((state) => state.savedSessions);
  const activeSessionId = useChatStore((state) => state.activeSessionId);
  const privacyEnabled = useHistoryPrivacyStore((state) => state.isEnabled);
  const activeView = useUIStore((state) => state.activeView);
  const appSettings = useSettingsStore((state) => state.appSettings);
  const route = resolveChatApiRoute(appSettings, currentChatSettings);
  const sessions = useMemo(() => sortSessionsByRecency(savedSessions), [savedSessions]);
  const recentSessions = bestMatches(sessions, search, (session) =>
    defaultFilter(`session ${session.id}`, search, [session.title || t('newChat')]),
  );
  const { models, duplicateNames } = useMemo(() => {
    const models = sortModels(availableModels.filter((model) => !model.unavailable));
    const names = new Set<string>();
    const duplicateNames = new Set<string>();
    for (const { name } of models) {
      if (names.has(name)) duplicateNames.add(name);
      names.add(name);
    }
    return { models, duplicateNames };
  }, [availableModels]);
  const matches = bestMatches(models, search, (model) => defaultFilter(modelValue(model), search));
  return (
    <>
      {recentSessions.length > 0 && (
        <>
          <CommandGroup heading={t('commandGroupRecent')}>
            {recentSessions.map((session) => {
              const selected = session.id === activeSessionId && activeView === 'chat';
              const title = session.title || t('newChat');
              return (
                <CommandItem
                  key={session.id}
                  value={`session ${session.id}`}
                  keywords={[title]}
                  onSelect={() => onSelectSession(session.id)}
                >
                  <MessageSquare className="text-[var(--theme-text-secondary)] shrink-0" />
                  <span className="min-w-0 flex-1 truncate">
                    {privacyEnabled && !selected ? <HiddenSessionTitle /> : title}
                  </span>
                  {selected && <Check className="text-[var(--theme-text-link)] shrink-0" />}
                  {session.isPinned && <Pin className="text-[var(--theme-text-link)] shrink-0" />}
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandSeparator />
        </>
      )}
      {matches.length > 0 && (
        <>
          <CommandGroup heading={t('commandGroupModels')}>
            {matches.map((model) => {
              const providerId = model.providerId ?? GEMINI_PROVIDER_ID;
              const selected = route.modelId === model.id && (route.providerId ?? GEMINI_PROVIDER_ID) === providerId;
              const details = [
                model.connectionName,
                duplicateNames.has(model.name) && model.name !== model.id && model.id,
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <CommandItem
                  key={`${providerId}:${model.id}`}
                  value={modelValue(model)}
                  disabled={modelSwitchDisabled}
                  aria-current={selected || undefined}
                  onSelect={() => {
                    onSelectModel(model.id, providerId);
                    toast.success(interpolate(t('commandSwitchedModel'), { name: model.name || model.id }));
                  }}
                >
                  <span className="flex shrink-0 items-center">{getModelIcon(model)}</span>
                  <span className="min-w-0 flex-1 wrap-anywhere text-[var(--theme-text-primary)]">
                    <span>{model.name || model.id}</span>
                    {details && (
                      <span className="block text-xs font-normal text-[var(--theme-text-secondary)]">{details}</span>
                    )}
                  </span>
                  {selected && <Check className="shrink-0 text-[var(--theme-text-link)]" />}
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandSeparator />
        </>
      )}
    </>
  );
};

export const GlobalCommandPalette: React.FC<GlobalCommandPaletteProps> = ({
  availableModels,
  currentChatSettings,
  modelSwitchDisabled,
  onSelectModel,
  onNewChat,
  onSelectSession,
  onOpenExportModal,
  onClearCurrentChat,
}) => {
  const { t } = useI18n();
  const newChatShortcut = useSettingsStore((state) => getShortcutDisplay('general.newChat', state.appSettings));
  const logsShortcut = useSettingsStore((state) => getShortcutDisplay('general.openLogs', state.appSettings));

  const isOpen = useUIStore((state) => state.isCommandPaletteOpen);
  const setIsOpen = useUIStore((state) => state.setIsCommandPaletteOpen);
  const setIsSettingsModalOpen = useUIStore((state) => state.setIsSettingsModalOpen);
  const setIsLogViewerOpen = useUIStore((state) => state.setIsLogViewerOpen);
  const setActiveView = useUIStore((state) => state.setActiveView);
  const toggleHistorySidebar = useUIStore((state) => state.toggleHistorySidebar);

  const setActiveSessionId = useChatStore((state) => state.setActiveSessionId);

  const runCommand = (action: () => void) => {
    setIsOpen(false);
    action();
  };

  return (
    <CommandDialog
      open={isOpen}
      onOpenChange={setIsOpen}
      closeLabel={t('close')}
      label={t('commandPalettePlaceholder')}
    >
      <CommandInput placeholder={t('commandPalettePlaceholder')} closeLabel={t('close')} />
      <CommandList>
        <CommandEmpty>{t('commandPaletteEmpty')}</CommandEmpty>

        <CommandGroup heading={t('commandGroupCommon')}>
          <CommandItem
            value={`new chat ${t('commandNewChat')}`}
            onSelect={() =>
              runCommand(() => {
                if (onNewChat) onNewChat();
                else setActiveSessionId(null);
                toast.success(t('commandCreatedSession'));
              })
            }
          >
            <Plus className="text-[var(--theme-text-link)]" />
            <span>{t('commandNewChat')}</span>
            {newChatShortcut && <CommandShortcut>{newChatShortcut}</CommandShortcut>}
          </CommandItem>

          <CommandItem
            value={`toggle sidebar ${t('commandToggleSidebar')}`}
            onSelect={() => runCommand(() => toggleHistorySidebar())}
          >
            <FolderKanban className="text-[var(--theme-text-secondary)]" />
            <span>{t('commandToggleSidebar')}</span>
          </CommandItem>

          {onOpenExportModal && (
            <CommandItem value={`export chat ${t('commandExportChat')}`} onSelect={() => runCommand(onOpenExportModal)}>
              <Download className="text-[var(--theme-text-secondary)]" />
              <span>{t('commandExportChat')}</span>
            </CommandItem>
          )}

          {onClearCurrentChat && (
            <CommandItem
              value={`clear current chat ${t('commandClearChat')}`}
              onSelect={() => runCommand(onClearCurrentChat)}
            >
              <Trash2 className="text-[var(--theme-icon-error)]" />
              <span>{t('commandClearChat')}</span>
              <CommandShortcut>/clear</CommandShortcut>
            </CommandItem>
          )}
        </CommandGroup>

        <CommandSeparator />

        <SessionAndModelCommands
          availableModels={availableModels}
          currentChatSettings={currentChatSettings}
          modelSwitchDisabled={modelSwitchDisabled}
          onSelectSession={(id) => runCommand(() => onSelectSession(id))}
          onSelectModel={(id, providerId) => runCommand(() => onSelectModel(id, providerId))}
        />

        <CommandGroup heading={t('commandGroupTools')}>
          <CommandItem
            value={`web search online ${t('commandWebSearch')}`}
            onSelect={() =>
              runCommand(() => {
                toast.info(t('commandWebSearchTip'));
              })
            }
          >
            <Globe className="text-[var(--theme-text-secondary)]" />
            <span>{t('commandWebSearch')}</span>
            <CommandShortcut>/online</CommandShortcut>
          </CommandItem>

          <CommandItem
            value={`deep thinking reasoning ${t('commandDeepThinking')}`}
            onSelect={() =>
              runCommand(() => {
                toast.info(t('commandDeepThinkingTip'));
              })
            }
          >
            <Brain className="text-[var(--theme-text-secondary)]" />
            <span>{t('commandDeepThinking')}</span>
            <CommandShortcut>/deep</CommandShortcut>
          </CommandItem>

          <CommandItem
            value={`code execution python ${t('commandCodeExecution')}`}
            onSelect={() =>
              runCommand(() => {
                toast.info(t('commandCodeExecutionTip'));
              })
            }
          >
            <Code2 className="text-[var(--theme-text-secondary)]" />
            <span>{t('commandCodeExecution')}</span>
            <CommandShortcut>/code</CommandShortcut>
          </CommandItem>

          <CommandItem
            value={`google maps location ${t('commandMapsLocation')}`}
            onSelect={() =>
              runCommand(() => {
                toast.info(t('commandMapsLocationTip'));
              })
            }
          >
            <MapPinned className="text-[var(--theme-text-secondary)]" />
            <span>{t('commandMapsLocation')}</span>
            <CommandShortcut>/maps</CommandShortcut>
          </CommandItem>

          <CommandItem
            value={`url context web extract ${t('commandUrlContext')}`}
            onSelect={() =>
              runCommand(() => {
                toast.info(t('commandUrlContextTip'));
              })
            }
          >
            <LinkIcon className="text-[var(--theme-text-secondary)]" />
            <span>{t('commandUrlContext')}</span>
            <CommandShortcut>/url</CommandShortcut>
          </CommandItem>

          <CommandItem
            value={`image search media multimodal find ${t('multimodalSearchTitle')}`}
            onSelect={() =>
              runCommand(() => {
                useMultimodalSearchStore.getState().openModal();
              })
            }
          >
            <Sparkles className="text-[var(--theme-text-secondary)]" />
            <span>{t('multimodalSearchTitle')}</span>
            <CommandShortcut>/find</CommandShortcut>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading={t('commandGroupNav')}>
          <CommandItem
            value={`open settings ${t('commandOpenSettings')}`}
            onSelect={() =>
              runCommand(() => {
                setIsSettingsModalOpen(true);
              })
            }
          >
            <Settings className="text-[var(--theme-text-secondary)]" />
            <span>{t('commandOpenSettings')}</span>
          </CommandItem>

          <CommandItem
            value={`switch to library ${t('commandOpenLibrary')}`}
            onSelect={() =>
              runCommand(() => {
                setActiveView('library');
                toast.success(t('commandSwitchedLibrary'));
              })
            }
          >
            <Library className="text-[var(--theme-text-secondary)]" />
            <span>{t('commandOpenLibrary')}</span>
            <CommandShortcut>/library</CommandShortcut>
          </CommandItem>

          <CommandItem
            value={`open log viewer ${t('commandOpenLogViewer')}`}
            onSelect={() =>
              runCommand(() => {
                setIsLogViewerOpen(true);
              })
            }
          >
            <BarChart2 className="text-[var(--theme-text-secondary)]" />
            <span>{t('commandOpenLogViewer')}</span>
            {logsShortcut && <CommandShortcut>{logsShortcut}</CommandShortcut>}
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
};
