import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createAppSettings, createChatMessage, createThirdPartyConnection } from '@/test/data/factories';
import { renderWithProviders } from '@/test/render/providerRenderer';
import { setupStoreStateReset } from '@/test/stores/reset';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { useUIStore } from '@/stores/uiStore';
import { getChatApiErrorDetails } from '@/utils/chat/chatApiError';
import { MessageApiError } from './MessageApiError';

describe('MessageApiError', () => {
  setupStoreStateReset();

  it('opens the failed connection even when another provider is selected or filtered', () => {
    const provider = createThirdPartyConnection({ id: 'failed' });
    useSettingsStore.setState({ appSettings: createAppSettings({ thirdPartyApi: { connections: [provider] } }) });
    useProviderUiStore.setState({ selectedConnectionId: 'other', listFilterMode: 'disabled', listSearchQuery: 'old' });
    const onRetry = vi.fn();
    renderWithProviders(
      <MessageApiError
        messageId="answer"
        error={{ kind: 'key', providerId: provider.id, status: 401 }}
        detail="Request rejected"
        onRetry={onRetry}
      />,
      { language: 'zh' },
    );
    fireEvent.click(screen.getByRole('button', { name: '检查密钥' }));
    expect(useSettingsUiStore.getState()).toMatchObject({
      activeTab: 'providers',
      requestedFocusId: 'providers-api-key',
    });
    expect(useProviderUiStore.getState()).toMatchObject({
      selectedConnectionId: 'failed',
      listFilterMode: 'all',
      listSearchQuery: '',
    });
    expect(useUIStore.getState().isSettingsModalOpen).toBe(true);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('keeps legacy partial replies separate from diagnostics and requires explicit retry after switching', async () => {
    const message = createChatMessage({ role: 'error', content: 'Example 401\n\n[Error: 429 RESOURCE_EXHAUSTED]' });
    const { partial, detail, error } = getChatApiErrorDetails(message);
    expect(partial).toBe('Example 401');
    expect(error.kind).toBe('rate-limit');
    const onOpen = vi.fn();
    const onRetry = vi.fn();
    renderWithProviders(
      <div data-chat-pane="">
        <button type="button" data-chat-model-trigger="" onClick={onOpen}>
          Select
        </button>
        <MessageApiError messageId={message.id} error={error} detail={detail} onRetry={onRetry} />
      </div>,
      { language: 'en' },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Switch model' }));
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onRetry).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });
    expect(onRetry).toHaveBeenCalledExactlyOnceWith(message.id);
  });

  it('offers key setup for an older localized configuration error without an original prompt', () => {
    useSettingsStore.setState({ appSettings: createAppSettings({ useCustomApiConfig: false }) });
    const { detail, error } = getChatApiErrorDetails(
      createChatMessage({ role: 'error', content: '[未在设置中配置 API 密钥。]' }),
    );
    renderWithProviders(<MessageApiError messageId="a" error={error} detail={detail} />, { language: 'en' });
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Check API key' }));
    expect(useSettingsUiStore.getState()).toMatchObject({
      activeTab: 'gemini',
      requestedFocusId: 'api-custom-settings',
    });
  });

  it.each([
    ['invalid or missing server access password (401)', 'password'],
    ['403 PERMISSION_DENIED', 'permission'],
    ['model_not_found', 'model'],
    ['503 Service Unavailable', 'server'],
    ['Failed to fetch', 'network'],
    ['Inputs exceed the limit by 401 tokens', 'unknown'],
    ['Unrecognized error', 'unknown'],
  ])('recognizes %s in older messages', (content, kind) => {
    expect(getChatApiErrorDetails(createChatMessage({ role: 'error', content })).error.kind).toBe(kind);
  });
});
