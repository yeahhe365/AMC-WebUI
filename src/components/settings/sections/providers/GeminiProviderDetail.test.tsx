import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GeminiProviderDetail } from './GeminiProviderDetail';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { useProviderUiStore } from '@/stores/providerUiStore';

const models = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', visibleInSelector: true },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', visibleInSelector: true },
];

const renderDetail = (onUpdateModels = vi.fn()) =>
  render(
    <GeminiProviderDetail
      settings={{ ...DEFAULT_APP_SETTINGS, apiKey: 'test-key', useCustomApiConfig: true }}
      models={models}
      onUpdateModels={onUpdateModels}
      onUpdateSettings={vi.fn()}
    />,
  );

describe('GeminiProviderDetail', () => {
  beforeEach(() => {
    useProviderUiStore.getState().resetProviderUiState();
  });

  it('renders ApiConfigSection at top and model list at bottom', () => {
    const { container } = renderDetail();

    // API config comes before the model list.
    const apiConfig = container.querySelector('[data-settings-item="api-config"]');
    expect(apiConfig).not.toBeNull();
    const firstModelRow = screen.getByText('Gemini 2.5 Flash');
    expect(apiConfig!.compareDocumentPosition(firstModelRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Models header
    expect(screen.getAllByText(/Models|模型/i).length).toBeGreaterThanOrEqual(1);
    // Model items
    expect(screen.getByText('Gemini 2.5 Pro')).toBeInTheDocument();
  });

  it('reports visibility changes through the shared catalog handler', () => {
    const onUpdateModels = vi.fn();
    renderDetail(onUpdateModels);

    const eyeButtons = screen.getAllByTitle(/visible|hidden|隐藏|显示/i);
    fireEvent.click(eyeButtons[0]);

    expect(onUpdateModels).toHaveBeenCalledWith([{ ...models[0], visibleInSelector: false }, models[1]]);
  });

  it('allows configuring thinking budget tokens instead of reasoning effort', () => {
    renderDetail();

    const configButtons = screen.getAllByTitle(/model configuration|settingsmodelconfigtitle/i);
    fireEvent.click(configButtons[0]);

    const paramTab = screen.getByRole('tab', { name: /parameters|参数/i });
    fireEvent.click(paramTab);

    expect(screen.getByText(/Thinking Budget Tokens|思考预算/i)).toBeInTheDocument();
    expect(screen.queryByText(/Reasoning Effort/i)).not.toBeInTheDocument();
  });

  it('renders Gemini safety settings and does not render duplicate LiveUI section', () => {
    const { container } = renderDetail();

    expect(container.querySelector('[data-settings-item="gemini-safety"]')).toBeInTheDocument();
    expect(container.querySelector('[data-settings-item="models-live-artifacts"]')).not.toBeInTheDocument();
  });
});
