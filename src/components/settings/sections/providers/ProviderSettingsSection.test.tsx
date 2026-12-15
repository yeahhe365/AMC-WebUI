import { act, useState, type ComponentProps } from 'react';
import { fireEvent, within } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupStoreStateReset } from '@/test/stores/reset';
import { useSettingsStore } from '@/stores/settingsStore';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { createThirdPartyConnection } from '@/test/data/factories';
import { type AppSettings } from '@/types';
import { ProviderSettingsSection } from './ProviderSettingsSection';

describe('ProviderSettingsSection', () => {
  const renderer = setupTestRenderer({ providers: { language: 'zh' } });
  setupStoreStateReset();

  afterEach(() => {
    vi.clearAllMocks();
  });

  const createProps = (
    overrides: Partial<ComponentProps<typeof ProviderSettingsSection>> = {},
  ): ComponentProps<typeof ProviderSettingsSection> => {
    const base: AppSettings = useSettingsStore.getState().appSettings;
    return {
      settings: base,
      onUpdateSettings: vi.fn(),
      ...overrides,
    };
  };

  it('renders empty state when no third party connections exist', () => {
    const emptySettings: AppSettings = {
      ...useSettingsStore.getState().appSettings,
      thirdPartyApi: { connections: [] },
    };

    act(() => {
      renderer.root.render(<ProviderSettingsSection {...createProps({ settings: emptySettings })} />);
    });

    expect(renderer.container.textContent).toContain('尚未添加任何第三方模型服务商');
  });

  it('keeps the detail pane within the visible results and counts presets separately', () => {
    act(() => {
      renderer.root.render(<ProviderSettingsSection {...createProps()} />);
    });

    const view = within(renderer.container);
    const presetDetail = () => view.queryByRole('button', { name: '使用此预设' })?.closest('section') ?? null;
    expect(presetDetail()?.querySelector('h3')).toHaveTextContent('DeepSeek');
    expect(view.getByRole('button', { name: '已停用 0' })).toBeInTheDocument();
    expect(view.getByRole('button', { name: /^预设 \d+$/ })).toBeInTheDocument();

    act(() => {
      fireEvent.change(view.getByRole('textbox', { name: /搜索服务商平台/ }), { target: { value: 'OpenAI' } });
    });
    expect(presetDetail()?.querySelector('h3')).toHaveTextContent('OpenAI');
    expect(view.queryByText('未找到匹配的服务商或预设。')).toBeNull();

    fireEvent.change(view.getByRole('textbox', { name: /搜索服务商平台/ }), { target: { value: 'gpt-6.2-astra' } });
    expect(view.getByRole('button', { name: '预设 1' })).toBeInTheDocument();
    expect(view.getByRole('button', { name: '全部 1' })).toBeInTheDocument();
    expect(presetDetail()).toHaveTextContent('gpt-6.2-astra');
    expect(presetDetail()).toHaveTextContent('OpenAI 兼容');

    act(() => view.getByRole('button', { name: '已停用 0' }).click());
    expect(presetDetail()).toBeNull();
    expect(view.queryByTestId('preset-item-openai')).toBeNull();
  });

  it('renders provider list and details when connections exist', () => {
    const connection1 = createThirdPartyConnection({
      id: 'conn-muse',
      name: 'Muse',
      templateId: 'custom-openai',
      models: [
        {
          id: 'muse-spark-1.3',
          name: 'Muse Spark 1.3 Contributor',
          visibleInSelector: true,
          enableThinking: true,
          enableTools: true,
        },
      ],
      enabled: true,
    });

    const settingsWithConn: AppSettings = {
      ...useSettingsStore.getState().appSettings,
      thirdPartyApi: {
        connections: [connection1],
      },
    };

    act(() => {
      renderer.root.render(<ProviderSettingsSection {...createProps({ settings: settingsWithConn })} />);
    });

    expect(renderer.container.textContent).toContain('Muse');
    expect(renderer.container.textContent).toContain('Muse Spark 1.3 Contributor');
    expect(renderer.container.textContent).toContain('API 密钥');
    expect(renderer.container.textContent).toContain('API 地址');
    expect(renderer.container.textContent).toContain('测试连通性');
  });

  it('persists selectedConnectionId and restores it on render', () => {
    const conn1 = createThirdPartyConnection({
      id: 'conn-1',
      name: 'Provider One',
      models: [{ id: 'p1-m1', name: 'Model 1', visibleInSelector: true }],
    });
    const conn2 = createThirdPartyConnection({
      id: 'conn-2',
      name: 'Provider Two',
      models: [{ id: 'p2-m1', name: 'Model 2', visibleInSelector: true }],
    });

    const settingsWithTwoConns: AppSettings = {
      ...useSettingsStore.getState().appSettings,
      thirdPartyApi: {
        connections: [conn1, conn2],
      },
    };

    // Pre-select conn-2 in providerUiStore
    useProviderUiStore.getState().setSelectedConnectionId('conn-2');

    act(() => {
      renderer.root.render(<ProviderSettingsSection {...createProps({ settings: settingsWithTwoConns })} />);
    });

    expect(renderer.container.textContent).toContain('Provider Two');
    expect(renderer.container.textContent).toContain('Model 2');
  });

  it('does not render Gemini and switches between third party connections', () => {
    const conn1 = createThirdPartyConnection({
      id: 'conn-1',
      name: 'Provider One',
      models: [{ id: 'p1-m1', name: 'Model 1', visibleInSelector: true }],
    });
    const conn2 = createThirdPartyConnection({
      id: 'conn-2',
      name: 'Provider Two',
      models: [{ id: 'p2-m1', name: 'Model 2', visibleInSelector: true }],
    });

    const settingsWithConn: AppSettings = {
      ...useSettingsStore.getState().appSettings,
      thirdPartyApi: {
        connections: [conn1, conn2],
      },
    };

    act(() => {
      renderer.root.render(<ProviderSettingsSection {...createProps({ settings: settingsWithConn })} />);
    });

    expect(renderer.container.textContent).not.toContain('Google Gemini');

    fireEvent.click(within(renderer.container).getByRole('button', { name: /^Provider Two$/ }));

    expect(useProviderUiStore.getState().selectedConnectionId).toBe('conn-2');
  });

  it('duplicates connection when duplicate button is clicked in detail header', () => {
    const conn1 = createThirdPartyConnection({
      id: 'conn-source',
      name: 'Source Provider',
      baseUrl: 'https://api.source.com/v1',
      models: [{ id: 'src-m1', name: 'Src Model 1', visibleInSelector: true }],
    });

    const onUpdateSettings = vi.fn();
    const settingsWithConn: AppSettings = {
      ...useSettingsStore.getState().appSettings,
      thirdPartyApi: {
        connections: [conn1],
      },
    };

    act(() => {
      renderer.root.render(
        <ProviderSettingsSection
          {...createProps({ settings: settingsWithConn, onUpdateSettings, initialSelectedId: 'conn-source' })}
        />,
      );
    });

    const dupButton = renderer.container.querySelector<HTMLButtonElement>('[data-testid="provider-duplicate-button"]');
    expect(dupButton).not.toBeNull();

    act(() => {
      dupButton?.click();
    });

    expect(onUpdateSettings).toHaveBeenCalledTimes(1);
    const updatedApi = onUpdateSettings.mock.calls[0][0].thirdPartyApi;
    expect(updatedApi.connections).toHaveLength(2);
    const cloned = updatedApi.connections[1];
    expect(cloned.name).toContain('Source Provider');
    expect(cloned.id).not.toBe('conn-source');
    expect(cloned.models[0].providerId).toBe(cloned.id);
  });

  it('adds a preset as a disabled connection only after explicit adoption', () => {
    const onUpdateSettings = vi.fn();
    const settings = { ...useSettingsStore.getState().appSettings, thirdPartyApi: { connections: [] } };

    const SettingsFixture = () => {
      const [current, setCurrent] = useState<AppSettings>(settings);
      return (
        <ProviderSettingsSection
          {...createProps({
            settings: current,
            onUpdateSettings: (updates) => {
              onUpdateSettings(updates);
              setCurrent((previous) => ({ ...previous, ...updates }));
            },
          })}
        />
      );
    };
    act(() => renderer.root.render(<SettingsFixture />));
    const preset = renderer.container.querySelector<HTMLButtonElement>('[data-testid="preset-item-openai"]');
    expect(preset).not.toBeNull();
    act(() => preset?.click());
    expect(onUpdateSettings).not.toHaveBeenCalled();

    const adopt = Array.from(renderer.container.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === '使用此预设',
    );
    expect(adopt).toBeDefined();
    act(() => adopt?.click());

    expect(onUpdateSettings).toHaveBeenCalledOnce();
    const [connection] = onUpdateSettings.mock.calls[0][0].thirdPartyApi.connections;
    expect(connection).toMatchObject({ templateId: 'openai', enabled: false, apiKey: null });
    expect(connection.id).toBe(useProviderUiStore.getState().selectedConnectionId);
    expect(connection.models.every((model: { providerId: string }) => model.providerId === connection.id)).toBe(true);
  });

  it('opens ProviderCreateDrawer when add connection button is clicked', () => {
    const emptySettings: AppSettings = {
      ...useSettingsStore.getState().appSettings,
      thirdPartyApi: { connections: [] },
    };

    act(() => {
      renderer.root.render(<ProviderSettingsSection {...createProps({ settings: emptySettings })} />);
    });

    // Custom provider modal should not be in document yet
    expect(document.querySelector('#provider-drawer-baseurl')).toBeNull();

    const addBtn = renderer.container.querySelector<HTMLButtonElement>('[data-settings-item="providers-add"]');
    expect(addBtn).not.toBeNull();

    act(() => {
      addBtn?.click();
    });

    // Custom provider modal should now be open
    expect(document.querySelector('#provider-drawer-baseurl')).not.toBeNull();
    expect(document.querySelector('[data-testid="add-provider-confirm-button"]')).not.toBeNull();
  });
});
