import { act, type ComponentProps } from 'react';
import type { SupportedLanguage } from '@/i18n/languageRegistry';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '@/stores/settingsStore';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { setupStoreStateReset } from '@/test/stores/reset';
import type { AppSettings } from '@/types';
import { SERVER_MANAGED_API_KEY } from '@/utils/api/apiKeySelection';
import { ApiConfigSection } from './ApiConfigSection';

const { getConfiguredApiClientMock, generateContentMock } = vi.hoisted(() => ({
  getConfiguredApiClientMock: vi.fn(),
  generateContentMock: vi.fn(),
}));

vi.mock('@/hooks/ui/useDevice', () => ({
  useResponsiveValue: vi.fn(() => 18),
}));

vi.mock('@/services/api/apiClient', () => ({
  getConfiguredApiClient: getConfiguredApiClientMock,
}));

describe('ApiConfigSection', () => {
  const renderer = setupTestRenderer();
  setupStoreStateReset();
  const settingsFixture: AppSettings = {
    ...useSettingsStore.getState().appSettings,
  };

  const createApiConfigProps = (
    overrides: Partial<ComponentProps<typeof ApiConfigSection>> = {},
  ): ComponentProps<typeof ApiConfigSection> => ({
    useCustomApiConfig: true,
    setUseCustomApiConfig: vi.fn(),
    apiKey: null,
    setApiKey: vi.fn(),
    apiProxyUrl: null,
    setApiProxyUrl: vi.fn(),
    useApiProxy: false,
    setUseApiProxy: vi.fn(),
    serverManagedApi: false,
    settings: settingsFixture,
    onUpdate: vi.fn(),
    ...overrides,
  });

  const renderApiConfigSection = async (
    overrides: Partial<ComponentProps<typeof ApiConfigSection>> & { language?: SupportedLanguage } = {},
  ) => {
    const { language = 'en', ...props } = overrides;

    await act(async () => {
      useSettingsStore.setState({ language });
      renderer.root.render(<ApiConfigSection {...createApiConfigProps(props)} />);
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    generateContentMock.mockResolvedValue({});
    getConfiguredApiClientMock.mockReturnValue({
      models: {
        generateContent: generateContentMock,
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows running connection test in server-managed mode without a browser-held key', async () => {
    await renderApiConfigSection({
      apiProxyUrl: 'https://proxy.example.com/v1beta',
      useApiProxy: true,
      serverManagedApi: true,
      settings: { ...settingsFixture, serverAccessPassword: 'fixture-access-password' },
    });

    expect(renderer.container.textContent).not.toContain('API & Connections');

    const testButton = Array.from(renderer.container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Test Gemini Request'),
    );

    expect(testButton).toBeDefined();
    expect(testButton?.hasAttribute('disabled')).toBe(false);

    await act(async () => {
      testButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    await vi.waitFor(() => {
      expect(getConfiguredApiClientMock).toHaveBeenCalled();
    });
    expect(getConfiguredApiClientMock).toHaveBeenCalledWith(SERVER_MANAGED_API_KEY, undefined, {
      settings: expect.objectContaining({
        useApiProxy: true,
        apiProxyUrl: 'https://proxy.example.com/v1beta',
        serverAccessPassword: 'fixture-access-password',
      }),
    });

    await vi.waitFor(() => {
      expect(generateContentMock).toHaveBeenCalledWith({
        model: 'gemini-4-hydrogen',
        contents: 'Hello',
      });
    });

    await vi.waitFor(() => {
      expect(renderer.container.textContent).toContain('Connection Successful');
      expect(renderer.container.textContent).toContain('Authenticated via server-managed key');
    });
  });

  it('updates translated labels when the global language changes', async () => {
    await renderApiConfigSection();

    expect(renderer.container.textContent).not.toContain('API & Connections');
    expect(renderer.container.textContent).toContain('Test Gemini Request');
    expect(renderer.container.textContent).toContain('Manage Providers');

    act(() => {
      useSettingsStore.setState({ language: 'zh' });
    });

    expect(renderer.container.textContent).not.toContain('API 与连接');
    expect(renderer.container.textContent).toContain('测试 Gemini 请求');
    expect(renderer.container.textContent).toContain('前往服务商设置');
  });

  it('shows the providers redirect card and navigates to the providers tab', async () => {
    await renderApiConfigSection();

    expect(renderer.container.textContent).toContain('Providers');
    expect(renderer.container.textContent).toContain('Manage Providers');

    const manageButton = Array.from(renderer.container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Manage Providers'),
    );
    expect(manageButton).toBeDefined();

    act(() => {
      manageButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(useSettingsUiStore.getState().activeTab).toBe('providers');
  });

  it('groups optional Live and embedding credentials in one disclosure', async () => {
    await renderApiConfigSection({ apiKey: 'browser-key' });

    const live = renderer.container.querySelector('#live-api-key-input');
    const embedding = renderer.container.querySelector('#embedding-api-key-input');
    const disclosure = live?.closest('details');

    expect(disclosure).not.toBeNull();
    expect(disclosure).not.toHaveAttribute('open');
    expect(embedding?.closest('details')).toBe(disclosure);
    expect(disclosure?.querySelector('summary')?.textContent).toContain('Dedicated API keys');
    expect(disclosure?.textContent).not.toContain('/api/live-token');
  });

  it('keeps the server credential in use when the custom key is empty after parsing', async () => {
    await renderApiConfigSection({
      apiKey: ' , ',
      apiProxyUrl: '/api/gemini',
      useApiProxy: true,
      serverManagedApi: true,
    });

    const button = Array.from(renderer.container.querySelectorAll('button')).find((node) =>
      node.textContent?.includes('Test Gemini Request'),
    );
    await act(async () => button?.click());
    expect(getConfiguredApiClientMock).toHaveBeenCalledWith(SERVER_MANAGED_API_KEY, undefined, {
      settings: expect.objectContaining({ apiProxyUrl: '/api/gemini' }),
    });
  });

  it('renders server access password section and displays configured value', async () => {
    const onUpdate = vi.fn();
    await renderApiConfigSection({
      settings: {
        ...settingsFixture,
        serverAccessPassword: 'initial-password',
      },
      onUpdate,
    });

    const input = renderer.container.querySelector<HTMLInputElement>('[data-testid="server-access-password-input"]');
    expect(input).not.toBeNull();
    expect(input?.value).toBe('initial-password');
  });
});
