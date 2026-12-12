import { act } from 'react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupStoreStateReset } from '@/test/stores/reset';
import { createThirdPartyConnection } from '@/test/data/factories';
import * as modelHealthCheck from '@/utils/model/modelHealthCheck';
import * as anthropicApi from '@/services/api/protocols/anthropic/anthropicApi';
import * as openaiCompatibleApi from '@/services/api/protocols/openai-compatible/openaiCompatibleApi';
import * as openaiResponsesApi from '@/services/api/protocols/openai-responses/openaiResponsesApi';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { ProviderDetail } from './ProviderDetail';

describe('ProviderDetail', () => {
  const renderer = setupTestRenderer({ providers: { language: 'zh' } });
  setupStoreStateReset();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const baseConnection = createThirdPartyConnection({
    id: 'conn-deepseek',
    name: 'DeepSeek Official',
    templateId: 'deepseek',
    baseUrl: 'https://api.deepseek.com',
    apiKey: 'sk-deepseek-test',
    modelId: 'deepseek-chat',
    models: [
      { id: 'deepseek-chat', name: 'DeepSeek V3', visibleInSelector: true },
      { id: 'deepseek-reasoner', name: 'DeepSeek R1', visibleInSelector: true },
    ],
    enabled: true,
  });

  it('renders provider name, models, and batch health check button', () => {
    act(() => {
      renderer.root.render(
        <ProviderDetail connection={baseConnection} onUpdateConnection={vi.fn()} onOpenEdit={vi.fn()} />,
      );
    });

    expect(renderer.container.textContent).toContain('DeepSeek Official');
    expect(renderer.container.textContent).toContain('DeepSeek V3');
    expect(renderer.container.textContent).toContain('DeepSeek R1');
    expect(renderer.container.textContent).toContain('测活');
  });

  it('executes batch health check and allows disabling failed models', async () => {
    const onUpdateConnection = vi.fn();

    vi.spyOn(modelHealthCheck, 'runBatchModelHealthCheck').mockImplementation(async (_, _models, opts = {}) => {
      const summary: modelHealthCheck.BatchHealthCheckSummary = {
        total: 2,
        successCount: 1,
        errorCount: 1,
        skippedCount: 0,
        avgLatencyMs: 180,
        results: {
          'deepseek-chat': {
            connectionId: 'conn-deepseek',
            status: 'success',
            latencyMs: 180,
            modelId: 'deepseek-chat',
            timestamp: Date.now(),
            grade: 'fast',
          },
          'deepseek-reasoner': {
            connectionId: 'conn-deepseek',
            status: 'error',
            latencyMs: 0,
            modelId: 'deepseek-reasoner',
            timestamp: Date.now(),
            grade: 'error',
            errorMessage: '404 Model Not Found',
          },
        },
      };
      opts.onProgress?.({
        completed: 1,
        total: 2,
        currentModelId: 'deepseek-chat',
        latestResult: summary.results['deepseek-chat'],
      });
      opts.onProgress?.({
        completed: 2,
        total: 2,
        currentModelId: 'deepseek-reasoner',
        latestResult: summary.results['deepseek-reasoner'],
      });
      return summary;
    });

    act(() => {
      renderer.root.render(
        <ProviderDetail connection={baseConnection} onUpdateConnection={onUpdateConnection} onOpenEdit={vi.fn()} />,
      );
    });

    const batchCheckBtn = Array.from(renderer.container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('测活'),
    );
    expect(batchCheckBtn).toBeDefined();

    await act(async () => {
      batchCheckBtn?.click();
    });

    // Should show latency for success and error status for failed model
    expect(renderer.container.textContent).toContain('180ms');
    expect(renderer.container.textContent).toContain('404');
    expect(renderer.container.textContent).toContain('一键停用失效模型');

    // Click "一键停用失效模型"
    const disableFailedBtn = Array.from(renderer.container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('一键停用失效模型'),
    );
    expect(disableFailedBtn).toBeDefined();

    act(() => {
      disableFailedBtn?.click();
    });

    const confirmButton = Array.from(document.querySelectorAll('[role="alertdialog"] button')).find((button) =>
      button.textContent?.includes('停用失效模型'),
    );
    expect(confirmButton).toBeDefined();
    act(() => {
      (confirmButton as HTMLButtonElement | undefined)?.click();
    });

    expect(onUpdateConnection).toHaveBeenCalledWith({
      models: [
        { id: 'deepseek-chat', name: 'DeepSeek V3', visibleInSelector: true },
        { id: 'deepseek-reasoner', name: 'DeepSeek R1', visibleInSelector: false },
      ],
    });
  });

  it('probes a single model on clicking row probe button', async () => {
    const probeSingleSpy = vi.spyOn(modelHealthCheck, 'probeSingleModel').mockResolvedValue({
      connectionId: 'conn-deepseek',
      status: 'success',
      latencyMs: 95,
      modelId: 'deepseek-chat',
      timestamp: Date.now(),
      grade: 'fast',
    });

    act(() => {
      renderer.root.render(
        <ProviderDetail connection={baseConnection} onUpdateConnection={vi.fn()} onOpenEdit={vi.fn()} />,
      );
    });

    const probeBtn = renderer.container.querySelector('button[title="单独测活该模型"]') as HTMLButtonElement;
    expect(probeBtn).not.toBeNull();

    await act(async () => {
      probeBtn.click();
    });

    expect(probeSingleSpy).toHaveBeenCalledWith(baseConnection, 'deepseek-chat');
    expect(renderer.container.textContent).toContain('95ms');
  });

  it('toggles batch mode, selects all and inverts selection', async () => {
    act(() => {
      renderer.root.render(
        <ProviderDetail connection={baseConnection} onUpdateConnection={vi.fn()} onOpenEdit={vi.fn()} />,
      );
    });

    expect(renderer.container.querySelector('[data-testid="batch-action-bar"]')).toBeNull();

    const batchToggleBtn = renderer.container.querySelector('button[title="批量管理模型"]') as HTMLButtonElement;
    expect(batchToggleBtn).not.toBeNull();

    act(() => {
      batchToggleBtn.click();
    });

    const bar = renderer.container.querySelector('[data-testid="batch-action-bar"]');
    expect(bar).not.toBeNull();
    expect(bar?.textContent).toContain('已选 0 / 2 项');

    // Click "全选"
    const selectAllBtn = Array.from(bar!.querySelectorAll('button')).find((b) => b.textContent?.includes('全选'));
    expect(selectAllBtn).toBeDefined();

    act(() => {
      selectAllBtn?.click();
    });

    expect(bar?.textContent).toContain('已选 2 / 2 项');
    expect(bar?.textContent).toContain('取消全选');

    // Click "反选"
    const invertBtn = Array.from(bar!.querySelectorAll('button')).find((b) => b.textContent?.includes('反选'));
    expect(invertBtn).toBeDefined();

    act(() => {
      invertBtn?.click();
    });

    expect(bar?.textContent).toContain('已选 0 / 2 项');
  });

  it('batch hides and shows selected models', async () => {
    const onUpdateConnection = vi.fn();

    act(() => {
      renderer.root.render(
        <ProviderDetail connection={baseConnection} onUpdateConnection={onUpdateConnection} onOpenEdit={vi.fn()} />,
      );
    });

    // Select the first model via row checkbox
    const batchToggle = renderer.container.querySelector<HTMLButtonElement>('button[title="批量管理模型"]');
    expect(batchToggle).not.toBeNull();
    act(() => batchToggle?.click());
    const rowCheckboxes = renderer.container.querySelectorAll('button[title="选中该模型"]');
    expect(rowCheckboxes.length).toBe(2);

    act(() => {
      (rowCheckboxes[0] as HTMLButtonElement).click();
    });

    const bar = renderer.container.querySelector('[data-testid="batch-action-bar"]');
    expect(bar).not.toBeNull();
    expect(bar?.textContent).toContain('已选 1 / 2 项');

    // Click "隐藏"
    const hideBtn = Array.from(bar!.querySelectorAll('button')).find((b) => b.textContent?.includes('隐藏'));
    expect(hideBtn).toBeDefined();

    act(() => {
      hideBtn?.click();
    });

    expect(onUpdateConnection).toHaveBeenCalledWith({
      models: [
        { id: 'deepseek-chat', name: 'DeepSeek V3', visibleInSelector: false },
        { id: 'deepseek-reasoner', name: 'DeepSeek R1', visibleInSelector: true },
      ],
    });

    // Click "显示"
    const showBtn = Array.from(bar!.querySelectorAll('button')).find((b) => b.textContent?.includes('显示'));
    expect(showBtn).toBeDefined();

    act(() => {
      showBtn?.click();
    });

    expect(onUpdateConnection).toHaveBeenCalledWith({
      models: [
        { id: 'deepseek-chat', name: 'DeepSeek V3', visibleInSelector: true },
        { id: 'deepseek-reasoner', name: 'DeepSeek R1', visibleInSelector: true },
      ],
    });
  });

  it('batch deletes selected models', async () => {
    const onUpdateConnection = vi.fn();

    act(() => {
      renderer.root.render(
        <ProviderDetail connection={baseConnection} onUpdateConnection={onUpdateConnection} onOpenEdit={vi.fn()} />,
      );
    });

    // Select the second model (deepseek-reasoner)
    const batchToggle = renderer.container.querySelector<HTMLButtonElement>('button[title="批量管理模型"]');
    expect(batchToggle).not.toBeNull();
    act(() => batchToggle?.click());
    const rowCheckboxes = renderer.container.querySelectorAll('button[title="选中该模型"]');
    act(() => {
      (rowCheckboxes[1] as HTMLButtonElement).click();
    });

    const bar = renderer.container.querySelector('[data-testid="batch-action-bar"]');
    const deleteBtn = Array.from(bar!.querySelectorAll('button')).find((b) => b.textContent?.includes('删除'));
    act(() => {
      deleteBtn?.click();
    });

    const confirmButtons = Array.from(document.querySelectorAll('button')).filter(
      (b) => b.textContent?.trim() === '删除',
    );
    const modalConfirmBtn = confirmButtons[confirmButtons.length - 1];
    act(() => {
      modalConfirmBtn?.click();
    });

    expect(onUpdateConnection).toHaveBeenCalledWith({
      models: [{ id: 'deepseek-chat', name: 'DeepSeek V3', visibleInSelector: true }],
      modelId: 'deepseek-chat',
    });
  });

  it('batch deletes active model and falls back to first remaining model', async () => {
    const onUpdateConnection = vi.fn();

    act(() => {
      renderer.root.render(
        <ProviderDetail connection={baseConnection} onUpdateConnection={onUpdateConnection} onOpenEdit={vi.fn()} />,
      );
    });

    // Select the first model (deepseek-chat, which is active connection.modelId)
    const batchToggle = renderer.container.querySelector<HTMLButtonElement>('button[title="批量管理模型"]');
    expect(batchToggle).not.toBeNull();
    act(() => batchToggle?.click());
    const rowCheckboxes = renderer.container.querySelectorAll('button[title="选中该模型"]');
    act(() => {
      (rowCheckboxes[0] as HTMLButtonElement).click();
    });

    const bar = renderer.container.querySelector('[data-testid="batch-action-bar"]');
    const deleteBtn = Array.from(bar!.querySelectorAll('button')).find((b) => b.textContent?.includes('删除'));

    act(() => {
      deleteBtn?.click();
    });

    const confirmButtons = Array.from(document.querySelectorAll('button')).filter(
      (b) => b.textContent?.trim() === '删除',
    );
    const modalConfirmBtn = confirmButtons[confirmButtons.length - 1];
    act(() => {
      modalConfirmBtn?.click();
    });

    expect(onUpdateConnection).toHaveBeenCalledWith({
      models: [{ id: 'deepseek-reasoner', name: 'DeepSeek R1', visibleInSelector: true }],
      modelId: 'deepseek-reasoner',
    });
  });

  it('batch probes only selected models', async () => {
    const runBatchSpy = vi.spyOn(modelHealthCheck, 'runBatchModelHealthCheck').mockResolvedValue({
      total: 1,
      successCount: 1,
      errorCount: 0,
      skippedCount: 0,
      avgLatencyMs: 120,
      results: {},
    });

    act(() => {
      renderer.root.render(
        <ProviderDetail connection={baseConnection} onUpdateConnection={vi.fn()} onOpenEdit={vi.fn()} />,
      );
    });

    // Select deepseek-chat only
    const batchToggle = renderer.container.querySelector<HTMLButtonElement>('button[title="批量管理模型"]');
    expect(batchToggle).not.toBeNull();
    act(() => batchToggle?.click());
    const rowCheckboxes = renderer.container.querySelectorAll('button[title="选中该模型"]');
    act(() => {
      (rowCheckboxes[0] as HTMLButtonElement).click();
    });

    const bar = renderer.container.querySelector('[data-testid="batch-action-bar"]');
    const probeSelectedBtn = Array.from(bar!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('测活已选'),
    );
    expect(probeSelectedBtn).toBeDefined();

    await act(async () => {
      probeSelectedBtn?.click();
    });

    expect(runBatchSpy).toHaveBeenCalledWith(
      baseConnection,
      [expect.objectContaining({ id: 'deepseek-chat' })],
      expect.anything(),
    );
  });

  describe('sync models dispatches on protocol', () => {
    const clickSyncModels = async () => {
      const syncBtn = Array.from(renderer.container.querySelectorAll('button')).find(
        (btn) => btn.textContent?.includes('拉取模型') || btn.textContent?.includes('同步模型'),
      );
      expect(syncBtn).toBeDefined();
      await act(async () => {
        syncBtn?.click();
      });
    };

    it('uses the Anthropic /v1/models fetcher for anthropic connections', async () => {
      const anthropicFetch = vi
        .spyOn(anthropicApi, 'fetchAnthropicModels')
        .mockResolvedValue([{ id: 'claude-sonnet-5', name: 'claude-sonnet-5' }]);
      const compatibleFetch = vi.spyOn(openaiCompatibleApi, 'fetchOpenAICompatibleModels');

      act(() => {
        renderer.root.render(
          <ProviderDetail
            connection={createThirdPartyConnection({
              id: 'conn-anthropic',
              templateId: 'anthropic',
              protocol: 'anthropic',
              baseUrl: 'https://api.anthropic.com',
              apiKey: 'sk-ant',
              modelId: 'claude-sonnet-5',
              models: [{ id: 'claude-sonnet-5', name: 'Claude Sonnet 5' }],
            })}
            onUpdateConnection={vi.fn()}
            onOpenEdit={vi.fn()}
          />,
        );
      });

      await clickSyncModels();

      expect(anthropicFetch).toHaveBeenCalledTimes(1);
      expect(compatibleFetch).not.toHaveBeenCalled();
    });

    it('uses the Responses fetcher for openai-responses connections', async () => {
      const responsesFetch = vi
        .spyOn(openaiResponsesApi, 'fetchOpenAIResponsesModels')
        .mockResolvedValue([{ id: 'gpt-5.6-sol', name: 'gpt-5.6-sol' }]);
      const compatibleFetch = vi.spyOn(openaiCompatibleApi, 'fetchOpenAICompatibleModels');

      act(() => {
        renderer.root.render(
          <ProviderDetail
            connection={createThirdPartyConnection({
              id: 'conn-responses',
              templateId: 'openai',
              protocol: 'openai-responses',
              baseUrl: 'https://api.openai.com/v1',
              apiKey: 'sk-openai',
            })}
            onUpdateConnection={vi.fn()}
            onOpenEdit={vi.fn()}
          />,
        );
      });

      await clickSyncModels();

      expect(responsesFetch).toHaveBeenCalledTimes(1);
      expect(compatibleFetch).not.toHaveBeenCalled();
    });

    it('persists and restores groupsCollapsed state in providerUiStore', () => {
      // Pre-collapse group "deepseek" in providerUiStore
      useProviderUiStore.getState().setGroupCollapsed('conn-deepseek', 'deepseek', true);

      act(() => {
        renderer.root.render(
          <ProviderDetail connection={baseConnection} onUpdateConnection={vi.fn()} onOpenEdit={vi.fn()} />,
        );
      });

      // Since deepseek group is collapsed, the models inside (DeepSeek V3, DeepSeek R1) should not be rendered
      expect(renderer.container.textContent).toContain('deepseek');
      expect(renderer.container.textContent).not.toContain('DeepSeek V3');

      // Click group toggle button to expand
      const groupBtn = Array.from(renderer.container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('deepseek'),
      );
      expect(groupBtn).toBeDefined();

      act(() => {
        groupBtn?.click();
      });

      expect(useProviderUiStore.getState().groupsCollapsedByConnection['conn-deepseek']?.['deepseek']).toBe(false);
      expect(renderer.container.textContent).toContain('DeepSeek V3');
    });

    it('restores persisted model probe results on render', () => {
      // Pre-populate probe results in store
      useProviderUiStore.getState().setModelProbeResult('conn-deepseek', 'deepseek-chat', {
        connectionId: 'conn-deepseek',
        status: 'success',
        latencyMs: 142,
        modelId: 'deepseek-chat',
        timestamp: Date.now(),
        grade: 'fast',
      });

      act(() => {
        renderer.root.render(
          <ProviderDetail connection={baseConnection} onUpdateConnection={vi.fn()} onOpenEdit={vi.fn()} />,
        );
      });

      expect(renderer.container.textContent).toContain('142ms');
    });

    it('filters models by capability tabs and displays Free/Thinking badges', () => {
      const connWithMultiCaps = createThirdPartyConnection({
        id: 'conn-caps',
        name: 'Multi Capability Provider',
        baseUrl: 'https://api.example.com',
        apiKey: 'sk-test',
        models: [
          { id: 'chat-model', name: 'Chat Standard', visibleInSelector: true },
          { id: 'deepseek-r1', name: 'DeepSeek R1', visibleInSelector: true },
          { id: 'meta-llama/llama-3-8b:free', name: 'Llama 3 Free', visibleInSelector: true },
          { id: 'dall-e-3', name: 'DALL-E 3', visibleInSelector: true },
        ],
        enabled: true,
      });

      act(() => {
        renderer.root.render(
          <ProviderDetail connection={connWithMultiCaps} onUpdateConnection={vi.fn()} onOpenEdit={vi.fn()} />,
        );
      });

      // Check badges exist
      expect(renderer.container.textContent).toMatch(/Thinking|思考/);
      expect(renderer.container.textContent).toMatch(/Free|免费/);
      expect(renderer.container.textContent).toMatch(/Image|生图/);

      // Check capability filter buttons exist
      const buttons = Array.from(renderer.container.querySelectorAll('button'));
      const freeTabBtn = buttons.find((b) => b.textContent?.includes('免费'));
      expect(freeTabBtn).toBeDefined();

      // Click Free filter tab
      act(() => {
        freeTabBtn?.click();
      });

      // After filtering by Free, only Llama 3 Free should be displayed
      expect(renderer.container.textContent).toContain('Llama 3 Free');
      expect(renderer.container.textContent).not.toContain('Chat Standard');
      expect(renderer.container.textContent).not.toContain('DALL-E 3');
    });

    it('renders duplicate button and triggers onDuplicateConnection when clicked', () => {
      const onDuplicate = vi.fn();
      act(() => {
        renderer.root.render(
          <ProviderDetail
            connection={baseConnection}
            onUpdateConnection={vi.fn()}
            onDuplicateConnection={onDuplicate}
            onOpenEdit={vi.fn()}
          />,
        );
      });

      const dupBtn = renderer.container.querySelector<HTMLButtonElement>('[data-testid="provider-duplicate-button"]');
      expect(dupBtn).not.toBeNull();

      act(() => {
        dupBtn?.click();
      });

      expect(onDuplicate).toHaveBeenCalledTimes(1);
    });
  });
});
