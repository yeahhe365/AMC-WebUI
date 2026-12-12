import { act, type ComponentProps } from 'react';
import type { SupportedLanguage } from '@/i18n/languageRegistry';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '@/stores/settingsStore';
import { useProviderUiStore } from '@/stores/providerUiStore';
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
    vi.unstubAllGlobals();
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
        config: { abortSignal: expect.any(AbortSignal) },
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

  it('uses the custom Gemini default and hides its result when that model is removed', async () => {
    const customModel = { id: 'gemini-custom-chat', name: 'Custom Gemini Chat' };
    await renderApiConfigSection({
      apiKey: 'fixture-key',
      testModels: [customModel],
      settings: { ...settingsFixture, modelId: customModel.id },
    });

    expect(renderer.container.querySelector('#api-test-model')).toHaveTextContent(customModel.name);
    const testButton = Array.from(renderer.container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Test Gemini Request'),
    );
    await act(async () => testButton?.click());

    expect(generateContentMock).toHaveBeenCalledWith(expect.objectContaining({ model: customModel.id }));
    expect(useProviderUiStore.getState().geminiTestResult?.modelId).toBe(customModel.id);

    await renderApiConfigSection({
      apiKey: 'fixture-key',
      testModels: [],
      settings: { ...settingsFixture, modelId: customModel.id },
    });
    expect(renderer.container.querySelector('#api-test-model')).toHaveTextContent('Gemini 4 Hydrogen');
    expect(renderer.container).not.toHaveTextContent('Connection Successful');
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

  it('shows the local request path and the upstream without exposing URL credentials', async () => {
    vi.stubGlobal('__AMC_RUNTIME_CONFIG__', { useApiProxy: true, apiProxyUrl: '/api/gemini' });
    await renderApiConfigSection({
      useApiProxy: true,
      apiProxyUrl: 'https://user:secret@proxy.example.test/custom?key=secret',
    });

    const summary = renderer.container.querySelector('[data-testid="gemini-request-path"]')?.parentElement;
    expect(summary?.textContent).toContain('/api/gemini');
    expect(summary?.textContent).toContain('https://proxy.example.test/custom');
    expect(summary?.textContent).not.toContain('secret');
  });

  it('shows localised guidance after a failed request and a success indicator only after testing', async () => {
    const apiKey = 'audit-example-key';
    const response = JSON.stringify({ error: { code: 401, message: `API key not valid (${apiKey}).` } });
    generateContentMock.mockRejectedValueOnce(Object.assign(new Error(response), { status: 401 }));
    await renderApiConfigSection({ apiKey, language: 'zh' });
    const keyField = renderer.container.querySelector('[data-settings-item="api-key"]');
    expect(keyField?.querySelector('button[aria-label="显示密码"]')).not.toBeNull();
    expect(renderer.container.querySelector('[role="status"]')).toBeNull();

    const testButton = () =>
      [...renderer.container.querySelectorAll('button')].find((button) =>
        button.textContent?.includes('测试 Gemini 请求'),
      );
    await act(async () => testButton()?.click());

    const alert = renderer.container.querySelector('[role="alert"]');
    expect(alert).toHaveTextContent('请检查当前使用的 Gemini API 密钥，然后重试。');
    expect(alert?.querySelector('details')).not.toHaveAttribute('open');
    expect(alert?.querySelector('pre')).toHaveTextContent('API key not valid');
    expect(alert?.querySelector('pre')).not.toHaveTextContent(apiKey);

    await act(async () => testButton()?.click());
    expect(renderer.container.querySelector('[role="status"]')).toHaveTextContent('连接成功');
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

  it.each([
    { accepted: [true, true], status: 'success', heading: 'Connection Successful' },
    { accepted: [true, false], status: 'partial', heading: 'Some keys connected' },
    { accepted: [false, false], status: 'error', heading: 'Connection Failed' },
  ])('reports a $status result, with outcomes in the configured order', async ({ accepted, status, heading }) => {
    const keys = ['fixture-first-key', 'fixture-second-key'];
    getConfiguredApiClientMock.mockImplementation((key: string) => ({
      models: {
        generateContent: accepted[keys.indexOf(key)]
          ? vi.fn().mockResolvedValue({})
          : vi.fn().mockRejectedValue(Object.assign(new Error(`Key rejected: ${key}`), { status: 401 })),
      },
    }));
    await renderApiConfigSection({ apiKey: `${keys[0]},\n'${keys[1]}'` });

    const button = [...renderer.container.querySelectorAll('button')].find((node) =>
      node.textContent?.includes('Test Gemini Request'),
    );
    await act(async () => button?.click());

    const tester = renderer.container.querySelector('[data-settings-item="api-connection-test"]');
    expect(tester?.querySelector('[role="status"], [role="alert"]')).toHaveTextContent(heading);
    expect(tester).toHaveTextContent(`${accepted.filter(Boolean).length} of 2 keys connected`);
    expect(getConfiguredApiClientMock.mock.calls.map(([key]) => key)).toEqual(keys);
    const result = useProviderUiStore.getState().geminiTestResult;
    expect(result).toMatchObject({ status, keyResults: accepted.map((ok) => ({ status: ok ? 'success' : 'error' })) });
    const rows = tester?.querySelectorAll('li');
    keys.forEach((key, index) => {
      expect(rows?.[index]).toHaveTextContent(`Key ${index + 1}`);
      expect(tester).not.toHaveTextContent(key);
      expect(JSON.stringify(result)).not.toContain(key);
    });
  });

  it('caps concurrent requests and cancels pending work when a later key is edited', async () => {
    const signals: AbortSignal[] = [];
    generateContentMock.mockImplementation(({ config: { abortSignal } }: { config: { abortSignal: AbortSignal } }) => {
      signals.push(abortSignal);
      return new Promise((_resolve, reject) => {
        abortSignal.addEventListener('abort', () => reject(abortSignal.reason), { once: true });
      });
    });
    await renderApiConfigSection({ apiKey: 'fixture-one\nfixture-two\nfixture-three\nfixture-four' });

    const button = [...renderer.container.querySelectorAll('button')].find((node) =>
      node.textContent?.includes('Test Gemini Request'),
    );
    await act(async () => button?.click());
    expect(signals).toHaveLength(3);

    await renderApiConfigSection({ apiKey: 'fixture-one\nfixture-replaced\nfixture-three\nfixture-four' });
    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(getConfiguredApiClientMock).toHaveBeenCalledTimes(3);
    expect(useProviderUiStore.getState().geminiTestResult).toBeNull();
    expect(button).toBeEnabled();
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
