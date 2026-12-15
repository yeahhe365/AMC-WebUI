import React, { useRef, useState } from 'react';
import { Globe, Check, Terminal, Link, X, Telescope, Calculator, MapPinned, Settings2, Wrench } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { IconPyodide, IconThinking } from '@/components/icons';
import { CHAT_INPUT_BUTTON_CLASS } from '@/constants/buttonClasses';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { COMPOSER_MENU_CLASS, MENU_ITEM_BUTTON_CLASS, MENU_ITEM_DEFAULT_STATE_CLASS } from '@/constants/menuClasses';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemIndicator,
} from '@/components/shared/DropdownMenu';
import { getCachedModelCapabilities } from '@/stores/modelCapabilitiesStore';
import { getChatToolsForSurface, type ChatToolIconKey } from '@/features/chat-tools/toolRegistry';
import { interpolate } from '@/i18n/interpolate';
import type {
  ChatSettings,
  ChatToolId,
  ChatToolToggleStates,
  ChatToolUtilityActions,
  GeoLocationCoordinates,
  ToggleableChatToolId,
} from '@/types';
import { GoogleMapsLocationModal } from './GoogleMapsLocationModal';
import { UrlContextModal } from './UrlContextModal';
import { formatLocationDisplay } from '@/utils/platform/geolocation';
import { useChatStore } from '@/stores/chatStore';

interface ToolsMenuProps {
  currentModelId: string;
  nanoBanana3Mode?: ChatSettings['nanoBanana3Mode'];
  /** Active session routing — Gemini built-in tools are hidden on third-party routes. */
  providerId?: string;
  toolStates: ChatToolToggleStates;
  toolUtilityActions: ChatToolUtilityActions;
  disabled: boolean;
  googleMapsLocation?: GeoLocationCoordinates;
  onUpdateGoogleMapsLocation?: (location: GeoLocationCoordinates | undefined) => void;
  onInsertUrls?: (urls: string[]) => void;
}

const ActiveToolBadge: React.FC<{
  label: string;
  onRemove: () => void;
  removeAriaLabel: string;
  icon: React.ReactNode;
  onConfigure?: () => void;
  configureAriaLabel?: string;
}> = ({ label, onRemove, removeAriaLabel, icon, onConfigure, configureAriaLabel }) =>
  onConfigure ? (
    <div className="inline-flex max-w-full min-w-0 items-center gap-0.5 rounded-full bg-[var(--theme-bg-accent)]/10 p-0.5">
      <button
        type="button"
        className={`flex min-h-8 min-w-0 cursor-pointer items-center gap-1.5 rounded-full pl-2.5 pr-1.5 text-sm text-[var(--theme-text-primary)] hover:text-[var(--theme-text-link)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
        onClick={onConfigure}
        aria-label={configureAriaLabel}
        title={configureAriaLabel}
      >
        <span aria-hidden="true" className="shrink-0 text-[var(--theme-text-link)]">
          {icon}
        </span>
        <span className="max-w-36 truncate font-medium">{label}</span>
      </button>
      <button
        type="button"
        className={`flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-secondary)] hover:text-[var(--theme-icon-error)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
        onClick={onRemove}
        aria-label={removeAriaLabel}
        title={removeAriaLabel}
      >
        <X size={14} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </div>
  ) : (
    <button
      type="button"
      className={`group flex min-h-9 max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--theme-bg-accent)]/10 px-2.5 text-sm text-[var(--theme-text-primary)] transition-colors select-none hover:bg-[var(--theme-bg-tertiary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
      onClick={onRemove}
      aria-label={removeAriaLabel}
      title={removeAriaLabel}
    >
      <span aria-hidden="true" className="relative flex size-3.5 shrink-0 items-center justify-center">
        <span className="group-hover:opacity-0 group-focus-visible:opacity-0">{icon}</span>
        <X
          size={14}
          strokeWidth={2.5}
          className="absolute inset-0 text-[var(--theme-icon-error)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
        />
      </span>
      <span className="truncate font-medium">{label}</span>
    </button>
  );

const isToggleableToolId = (id: ChatToolId): id is ToggleableChatToolId =>
  id === 'deepSearch' ||
  id === 'googleSearch' ||
  id === 'googleMaps' ||
  id === 'codeExecution' ||
  id === 'urlContext' ||
  id === 'alwaysKeepThinking';

type ConfigurableToolId = 'googleMaps' | 'urlContext';

const isConfigurableToolId = (id: ChatToolId): id is ConfigurableToolId => id === 'googleMaps' || id === 'urlContext';

const configurationLabels = {
  googleMaps: 'mapsLocationConfigure',
  urlContext: 'urlContextConfigure',
} as const;

const TOOL_MENU_ROW_CLASS = `${MENU_ITEM_BUTTON_CLASS} ${MENU_ITEM_DEFAULT_STATE_CLASS} min-h-10 cursor-pointer gap-3 rounded-lg`;

const renderToolIcon = (icon: ChatToolIconKey, size: number) => {
  switch (icon) {
    case 'telescope':
      return <Telescope size={size} strokeWidth={2} />;
    case 'globe':
      return <Globe size={size} strokeWidth={2} />;
    case 'map':
      return <MapPinned size={size} strokeWidth={2} />;
    case 'terminal':
      return <Terminal size={size} strokeWidth={2} />;
    case 'pyodide':
    case 'python':
      return <IconPyodide size={size} />;
    case 'link':
      return <Link size={size} strokeWidth={2} />;
    case 'calculator':
      return <Calculator size={size} strokeWidth={2} />;
    case 'brain':
      return <IconThinking size={size} />;
  }
};

export const ToolsMenu: React.FC<ToolsMenuProps> = ({
  currentModelId,
  nanoBanana3Mode,
  providerId,
  toolStates,
  toolUtilityActions,
  disabled,
  googleMapsLocation: propGoogleMapsLocation,
  onUpdateGoogleMapsLocation: propOnUpdateGoogleMapsLocation,
  onInsertUrls,
}) => {
  const { t } = useI18n();
  const [configuration, setConfiguration] = useState<{ toolId: ConfigurableToolId; fromMenu: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pendingConfiguration = useRef<ConfigurableToolId | null>(null);
  const isItemActionTriggeredRef = useRef(false);
  const storeGoogleMapsLocation = useChatStore((state) => {
    const session = state.savedSessions.find((session) => session.id === state.activeSessionId);
    return session?.settings?.googleMapsLocation ?? state.pendingChatSettings?.googleMapsLocation;
  });
  const setCurrentChatSettings = useChatStore((state) => state.setCurrentChatSettings);
  const effectiveLocation = propGoogleMapsLocation !== undefined ? propGoogleMapsLocation : storeGoogleMapsLocation;

  const handleUpdateLocation = (location: GeoLocationCoordinates | undefined) => {
    if (propOnUpdateGoogleMapsLocation) {
      propOnUpdateGoogleMapsLocation(location);
    } else {
      setCurrentChatSettings((prev) => ({
        ...prev,
        googleMapsLocation: location,
      }));
    }
  };

  const capabilities = getCachedModelCapabilities(currentModelId, nanoBanana3Mode);
  const runMenuAction = (action?: () => void) => {
    if (!action) return;
    isItemActionTriggeredRef.current = true;
    action();
  };

  const filteredItems = getChatToolsForSurface({
    surface: 'tools-menu',
    capabilities,
    providerId,
  }).filter((tool) => !isToggleableToolId(tool.id) || !!toolStates[tool.id]?.onToggle);

  if (filteredItems.length === 0) return null;
  const activeTools = filteredItems.filter((item) => isToggleableToolId(item.id) && toolStates[item.id]?.isEnabled);
  const activeCount = activeTools.length;
  const activeDescription = activeCount ? interpolate(t('toolsActiveCount'), { count: activeCount }) : undefined;
  const returnFocusRef = configuration?.fromMenu ? triggerRef : undefined;

  return (
    <div className="flex max-w-full min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            disabled={disabled}
            className={`${CHAT_INPUT_BUTTON_CLASS} relative shrink-0 bg-transparent hover:bg-[var(--theme-bg-tertiary)] data-[state=open]:bg-[var(--theme-bg-tertiary)] data-[state=open]:text-[var(--theme-text-primary)] ${activeCount ? 'text-[var(--theme-text-link)]' : 'text-[var(--theme-icon-attach)]'}`}
            aria-label={t('toolsButton')}
            aria-description={activeDescription}
            title={activeDescription ? `${t('toolsButton')} · ${activeDescription}` : t('toolsButton')}
          >
            <Wrench size={20} strokeWidth={2} aria-hidden="true" />
            {activeCount > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 grid size-4 place-items-center rounded-full border border-[var(--theme-bg-input)] bg-[var(--theme-bg-accent)] text-nano leading-none font-semibold text-[var(--theme-text-accent)] [@media(pointer:fine)]:@min-[34rem]/composer:hidden"
              >
                {activeCount}
              </span>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={8}
          className={COMPOSER_MENU_CLASS}
          onCloseAutoFocus={(event) => {
            // Let Radix release aria-hidden on the app before the dialog captures its siblings.
            const toolId = pendingConfiguration.current;
            if (toolId) {
              event.preventDefault();
              pendingConfiguration.current = null;
              setConfiguration({ toolId, fromMenu: true });
            }
            if (isItemActionTriggeredRef.current) {
              event.preventDefault();
              isItemActionTriggeredRef.current = false;
            }
          }}
        >
          {filteredItems.map((item) => {
            const label = t(item.labelKey);
            const icon = (
              <span aria-hidden="true" className="shrink-0 text-[var(--theme-text-secondary)]">
                {renderToolIcon(item.icon, 18)}
              </span>
            );
            const toolId = item.id;

            if (!isToggleableToolId(toolId)) {
              return (
                <DropdownMenuItem
                  key={toolId}
                  className={TOOL_MENU_ROW_CLASS}
                  onSelect={() => runMenuAction(toolUtilityActions.onCountTokens)}
                >
                  {icon}
                  <span className="font-medium">{label}</span>
                </DropdownMenuItem>
              );
            }

            const state = toolStates[toolId];
            return (
              <React.Fragment key={toolId}>
                <DropdownMenuCheckboxItem
                  checked={!!state?.isEnabled}
                  onCheckedChange={() => runMenuAction(state?.onToggle)}
                  className={TOOL_MENU_ROW_CLASS}
                >
                  {icon}
                  <span className="font-medium">{label}</span>
                  <DropdownMenuItemIndicator className="ml-auto shrink-0 text-[var(--theme-text-link)]">
                    <Check size={16} strokeWidth={2} aria-hidden="true" />
                  </DropdownMenuItemIndicator>
                </DropdownMenuCheckboxItem>
                {state?.isEnabled && isConfigurableToolId(toolId) && (
                  <DropdownMenuItem
                    className={`${TOOL_MENU_ROW_CLASS} pl-7`}
                    onSelect={() => {
                      pendingConfiguration.current = toolId;
                    }}
                  >
                    <Settings2 size={15} aria-hidden="true" className="shrink-0 text-[var(--theme-text-secondary)]" />
                    <span>{t(configurationLabels[toolId])}</span>
                  </DropdownMenuItem>
                )}
              </React.Fragment>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      {activeCount > 0 && (
        <div className="hidden max-w-full min-w-0 flex-wrap items-center gap-1.5 [@media(pointer:fine)]:@min-[34rem]/composer:flex">
          {activeTools.map((item) => {
            const toolId = item.id as ToggleableChatToolId;
            const onToggle = toolStates[toolId]?.onToggle;
            if (!onToggle) return null;
            const configurationLabel = isConfigurableToolId(toolId) ? t(configurationLabels[toolId]) : undefined;
            const location =
              toolId === 'googleMaps' && effectiveLocation ? formatLocationDisplay(effectiveLocation) : '';
            const label = t(item.shortLabelKey ?? item.labelKey);

            return (
              <ActiveToolBadge
                key={toolId}
                label={location ? `${label} · ${location}` : label}
                onRemove={onToggle}
                removeAriaLabel={interpolate(t('toolsDisableTool'), { tool: t(item.labelKey) })}
                icon={renderToolIcon(item.icon, 14)}
                onConfigure={
                  isConfigurableToolId(toolId) ? () => setConfiguration({ toolId, fromMenu: false }) : undefined
                }
                configureAriaLabel={configurationLabel}
              />
            );
          })}
        </div>
      )}

      {configuration?.toolId === 'googleMaps' && (
        <GoogleMapsLocationModal
          isOpen
          onClose={() => setConfiguration(null)}
          returnFocusRef={returnFocusRef}
          location={effectiveLocation}
          onSave={handleUpdateLocation}
        />
      )}
      {configuration?.toolId === 'urlContext' && (
        <UrlContextModal
          isOpen
          onClose={() => setConfiguration(null)}
          returnFocusRef={returnFocusRef}
          onInsertUrls={onInsertUrls}
          onEnableTool={toolStates.urlContext?.onToggle}
          isToolEnabled={!!toolStates.urlContext?.isEnabled}
        />
      )}
    </div>
  );
};
