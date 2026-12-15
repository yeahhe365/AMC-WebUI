import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GeminiProviderDetail } from './GeminiProviderDetail';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { useProviderUiStore } from '@/stores/providerUiStore';

const models = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', visibleInSelector: true },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', visibleInSelector: true },
];

const renderDetail = (onUpdateModels = vi.fn(), modelManagement = false, onNavigate = vi.fn()) =>
  render(
    <GeminiProviderDetail
      settings={{ ...DEFAULT_APP_SETTINGS, apiKey: 'test-key', useCustomApiConfig: true }}
      models={models}
      onUpdateModels={onUpdateModels}
      modelManagement={modelManagement}
      onNavigate={onNavigate}
      onUpdateSettings={vi.fn()}
    />,
  );

describe('GeminiProviderDetail', () => {
  beforeEach(() => {
    useProviderUiStore.getState().resetProviderUiState();
  });

  it('keeps credentials collapsed and opens the model manager without changing the default model', () => {
    const onNavigate = vi.fn();
    const onUpdateModels = vi.fn();
    const { container } = renderDetail(onUpdateModels, false, onNavigate);
    const credentials = container.querySelector('[data-settings-item="api-config"]');
    expect(credentials).not.toHaveAttribute('open');
    expect(credentials?.querySelector('[data-settings-item="api-key"]')).toBeInTheDocument();
    expect(container.querySelector('[data-settings-item="gemini-models"]')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /manage models|管理模型/i }));
    expect(onNavigate).toHaveBeenCalledWith('geminiModels');
    expect(onUpdateModels).not.toHaveBeenCalled();
  });

  it('keeps edits local until the list is saved', () => {
    const onUpdateModels = vi.fn();
    const { container } = renderDetail(onUpdateModels, true);
    expect(container.querySelector('[data-settings-item="gemini-models"]')).toBeInTheDocument();
    expect(container.querySelector('[data-settings-item="api-config"]')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /edit list|编辑列表/i }));
    fireEvent.change(screen.getByDisplayValue('Gemini 2.5 Flash'), { target: { value: 'Test' } });
    fireEvent.click(screen.getByRole('button', { name: /cancel|取消/i }));
    expect(screen.getByText('Gemini 2.5 Flash')).toBeInTheDocument();
    expect(onUpdateModels).not.toHaveBeenCalled();
  });

  it('reports visibility changes through the shared catalog handler', () => {
    const onUpdateModels = vi.fn();
    renderDetail(onUpdateModels, true);

    const eyeButtons = screen.getAllByTitle(/visible|hidden|隐藏|显示/i);
    fireEvent.click(eyeButtons[0]);

    expect(onUpdateModels).toHaveBeenCalledWith([{ ...models[0], visibleInSelector: false }, models[1]]);
  });

  it('allows configuring thinking budget tokens instead of reasoning effort', () => {
    renderDetail(vi.fn(), true);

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
