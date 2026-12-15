import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ProviderModelListSection } from './ProviderModelListSection';
import { useProviderUiStore } from '@/stores/providerUiStore';
import type { ModelOption } from '@/types';

const mockModels: ModelOption[] = [
  { id: 'm1', name: 'Model One', visibleInSelector: true },
  { id: 'm2', name: 'Model Two', visibleInSelector: false },
];

describe('ProviderModelListSection', () => {
  beforeEach(() => {
    useProviderUiStore.getState().resetProviderUiState();
  });

  it('renders model list and handles visible toggle', () => {
    const handleUpdate = vi.fn();
    render(
      <ProviderModelListSection
        providerId="test-provider"
        providerName="Test Provider"
        models={mockModels}
        onUpdateModels={handleUpdate}
        onProbeSingleModel={vi.fn()}
        onProbeBatchModels={vi.fn()}
      />,
    );

    expect(screen.getByText('Model One')).toBeInTheDocument();
    expect(screen.getByText('Model Two')).toBeInTheDocument();

    // Toggle visibility for m1
    const eyeButtons = screen.getAllByTitle(/visible|hidden|隐藏|显示/i);
    fireEvent.click(eyeButtons[0]);

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ id: 'm1', visibleInSelector: false })]),
    );
  });

  it('filters models via search input', () => {
    render(
      <ProviderModelListSection
        providerId="test-provider"
        providerName="Test Provider"
        models={mockModels}
        onUpdateModels={vi.fn()}
        onProbeSingleModel={vi.fn()}
        onProbeBatchModels={vi.fn()}
      />,
    );

    // Open search
    const searchBtn = screen.getByTitle(/search models|thirdpartysearchmodels/i);
    fireEvent.click(searchBtn);

    const searchInput = screen.getByPlaceholderText(/filter model/i);
    fireEvent.change(searchInput, { target: { value: 'Model Two' } });

    expect(screen.queryByText('Model One')).not.toBeInTheDocument();
    expect(screen.getByText('Model Two')).toBeInTheDocument();

    fireEvent.keyDown(searchInput, { key: 'Escape' });
    expect(searchBtn).toHaveFocus();
    expect(searchBtn).toHaveAttribute('aria-expanded', 'false');
    expect(searchInput).not.toBeInTheDocument();
    expect(screen.getByText('Model One')).toBeInTheDocument();
  });

  it('uses the latest provider callbacks and catalog for a retained model row', () => {
    const first = {
      providerId: 'first',
      providerName: 'Provider',
      models: mockModels,
      onUpdateModels: vi.fn(),
      onProbeSingleModel: vi.fn(),
      onProbeBatchModels: vi.fn(),
    };
    const next = {
      ...first,
      providerId: 'next',
      models: [mockModels[0], { id: 'm3', name: 'Model Three' }],
      onUpdateModels: vi.fn(),
      onProbeSingleModel: vi.fn(),
    };
    const { rerender } = render(<ProviderModelListSection {...first} />);
    rerender(<ProviderModelListSection {...next} />);

    const row = within(screen.getByRole('group', { name: 'Model One' }));
    fireEvent.click(row.getByTitle(/visible in chat selector/i));
    expect(next.onUpdateModels).toHaveBeenCalledWith([{ ...mockModels[0], visibleInSelector: false }, next.models[1]]);
    const probe = row.getByTitle(/test this model individually/i);
    fireEvent.click(probe);
    expect(next.onProbeSingleModel).toHaveBeenCalledWith('m1');
    expect(first.onProbeSingleModel).not.toHaveBeenCalled();
    expect(first.onUpdateModels).not.toHaveBeenCalled();

    rerender(<ProviderModelListSection {...next} probingModelIds={new Set(['m1'])} />);
    expect(probe).toBeDisabled();
    rerender(<ProviderModelListSection {...next} modelProbeResults={{ m1: { status: 'skipped' } }} />);
    expect(probe).toBeEnabled();
    expect(row.getByText('Skipped')).toBeInTheDocument();
  });

  it('shows the total selection across filters while select all acts on matching models', () => {
    render(
      <ProviderModelListSection
        providerId="test-provider"
        providerName="Test Provider"
        models={[mockModels[0], { ...mockModels[1], capabilities: { vision: true } }]}
        onUpdateModels={vi.fn()}
        onProbeSingleModel={vi.fn()}
        onProbeBatchModels={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Batch Manage Models' }));
    const actions = within(screen.getByTestId('batch-action-bar'));
    fireEvent.click(actions.getByRole('button', { name: 'Select all' }));
    fireEvent.click(screen.getByRole('button', { name: /Vision/ }));
    expect(screen.queryByText('Model One')).not.toBeInTheDocument();
    expect(actions.getByText('Selected 2 / 2 items')).toBeVisible();
    fireEvent.click(actions.getByRole('button', { name: 'Deselect all' }));
    expect(actions.getByText('Selected 1 / 2 items')).toBeVisible();
  });

  it('opens ModelConfigModal when clicking model settings button', () => {
    render(
      <ProviderModelListSection
        providerId="test-provider"
        providerName="Test Provider"
        models={mockModels}
        onUpdateModels={vi.fn()}
        onProbeSingleModel={vi.fn()}
        onProbeBatchModels={vi.fn()}
      />,
    );

    const configBtns = screen.getAllByTitle(/model configuration|settingsmodelconfigtitle/i);
    fireEvent.click(configBtns[0]);

    // Modal should be open with model name
    expect(screen.getByDisplayValue('Model One')).toBeInTheDocument();
  });

  it('renders callout card when no models are configured and triggers fetch models', () => {
    const handleSync = vi.fn();
    render(
      <ProviderModelListSection
        providerId="empty-provider"
        providerName="Empty Provider"
        models={[]}
        onUpdateModels={vi.fn()}
        onProbeSingleModel={vi.fn()}
        onProbeBatchModels={vi.fn()}
        onSyncRemoteModels={handleSync}
      />,
    );

    const emptyCard = screen.getByTestId('provider-no-models-card');
    expect(emptyCard).toBeInTheDocument();

    const fetchBtn = within(emptyCard).getByRole('button', { name: /fetch models|拉取模型/i });
    expect(fetchBtn).toBeInTheDocument();

    fireEvent.click(fetchBtn);
    expect(handleSync).toHaveBeenCalledTimes(1);
  });
});
