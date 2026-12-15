import { useState, type MouseEvent as ReactMouseEvent } from 'react';
import { ArrowLeftRight, KeyRound, RefreshCw, Settings2 } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import { useChatStore } from '@/stores/chatStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { useUIStore } from '@/stores/uiStore';
import { GEMINI_PROVIDER_ID, type ChatApiError } from '@/types';
import { resolveChatApiRoute } from '@/utils/chat/chatApiRoute';

const summaryKeys = {
  key: 'messageErrorKey',
  permission: 'messageErrorPermission',
  password: 'messageErrorPassword',
  model: 'messageErrorModel',
  'rate-limit': 'messageErrorRateLimit',
  network: 'messageErrorNetwork',
  server: 'messageErrorServer',
  file: 'messageErrorFile',
  unknown: '',
} as const;

function openApiSettings(error: ChatApiError) {
  const { appSettings } = useSettingsStore.getState();
  const { activeSessionId, savedSessions } = useChatStore.getState();
  const settings = savedSessions.find(({ id }) => id === activeSessionId)?.settings ?? appSettings;
  const providerId = error.providerId ?? resolveChatApiRoute(appSettings, settings).providerId;
  const thirdParty = Boolean(providerId && providerId !== GEMINI_PROVIDER_ID && error.kind !== 'password');
  let requestedFocusId = appSettings.useCustomApiConfig ? 'api-key' : 'api-custom-settings';
  if (thirdParty) {
    const connection = appSettings.thirdPartyApi?.connections.find(({ id }) => id === providerId);
    useProviderUiStore.setState({
      selectedConnectionId: connection?.id ?? null,
      listSearchQuery: '',
      listFilterMode: 'all',
    });
    requestedFocusId = connection ? 'providers-api-key' : 'providers-root';
  } else if (error.kind === 'password') {
    requestedFocusId = 'server-access-password';
  }
  useSettingsUiStore.getState().hydrateLegacySettingsUiPreferences();
  useSettingsUiStore.setState({ activeTab: thirdParty ? 'providers' : 'gemini', requestedFocusId });
  useUIStore.getState().setIsSettingsModalOpen(true);
}

function openModelPicker(event: ReactMouseEvent<HTMLButtonElement>) {
  const trigger = event.currentTarget
    .closest('[data-chat-pane]')
    ?.querySelector<HTMLButtonElement>('[data-chat-model-trigger]');
  if (!trigger || trigger.disabled) {
    useSettingsUiStore.getState().setActiveTab('general');
    useUIStore.getState().setIsSettingsModalOpen(true);
    return;
  }
  trigger.focus({ preventScroll: true });
  if (trigger.getAttribute('aria-expanded') !== 'true') {
    // Preserve pointer vs. keyboard entry so a tap does not raise the on-screen keyboard.
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: event.detail }));
  }
}

const buttonClassName = `inline-flex min-h-11 max-w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] px-2.5 py-1.5 text-sm font-medium text-[var(--theme-text-primary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] disabled:opacity-50 sm:pointer-fine:min-h-9 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`;

interface MessageApiErrorProps {
  messageId: string;
  error: ChatApiError;
  detail: string;
  onRetry?: (messageId: string) => void;
}

export function MessageApiError({ messageId, error, detail, onRetry }: MessageApiErrorProps) {
  const { t } = useI18n();
  const [isRetrying, setIsRetrying] = useState(false);
  const isBusy = useChatStore(
    (state) =>
      state.isSwitchingModel || Boolean(state.activeSessionId && state.loadingSessionIds.has(state.activeSessionId)),
  );
  const summaryKey = summaryKeys[error.kind];
  const checkKey = error.kind === 'key' || error.kind === 'permission';
  const switchModel = ['permission', 'model', 'rate-limit', 'server'].includes(error.kind);

  const retry = async () => {
    if (isRetrying || !onRetry) return;
    setIsRetrying(true);
    try {
      await onRetry(messageId);
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <div className="w-fit max-w-full rounded-2xl border border-[var(--theme-text-danger)]/20 bg-[var(--theme-bg-error-message)] px-3 py-2.5 text-[var(--theme-text-primary)] wrap-anywhere not-first:mt-3 sm:px-4 sm:py-3">
      <p role="status" className="whitespace-pre-wrap text-sm leading-relaxed">
        {summaryKey ? t(summaryKey) : detail || t('messageSenderUnknownError')}
      </p>
      {summaryKey && detail && (
        <details className="text-xs">
          <summary
            className={`w-fit cursor-pointer rounded py-2 text-[var(--theme-text-secondary)] [@media(pointer:coarse)]:py-3 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
          >
            {t('messageErrorDetails')}
            {error.status && ` · HTTP ${error.status}`}
          </summary>
          <div className="max-h-40 overflow-auto overscroll-contain pb-2 font-mono whitespace-pre-wrap">{detail}</div>
        </details>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-2 empty:hidden">
        {checkKey && (
          <button
            type="button"
            className={buttonClassName}
            aria-haspopup="dialog"
            onClick={() => openApiSettings(error)}
          >
            <KeyRound size={15} className="shrink-0" aria-hidden="true" /> {t('messageErrorCheckKey')}
          </button>
        )}
        {error.kind === 'password' && (
          <button
            type="button"
            className={buttonClassName}
            aria-haspopup="dialog"
            onClick={() => openApiSettings(error)}
          >
            <Settings2 size={15} className="shrink-0" aria-hidden="true" /> {t('settingsTitle')}
          </button>
        )}
        {switchModel && (
          <button
            type="button"
            className={buttonClassName}
            aria-haspopup="listbox"
            disabled={isBusy || isRetrying}
            onClick={openModelPicker}
          >
            <ArrowLeftRight size={15} className="shrink-0" aria-hidden="true" /> {t('messageErrorSwitchModel')}
          </button>
        )}
        {onRetry && (
          <button type="button" className={buttonClassName} disabled={isBusy || isRetrying} onClick={retry}>
            <RefreshCw size={15} className={isRetrying ? 'animate-spin' : ''} aria-hidden="true" />{' '}
            {t('retryButtonTitle')}
          </button>
        )}
      </div>
    </div>
  );
}
