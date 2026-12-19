import { act } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { setupStoreStateReset } from '@/test/stores/reset';
import { ModelSelector } from './ModelSelector';

describe('ModelSelector', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });
  setupStoreStateReset();

  const mockModels = [
    { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview' },
    { id: 'gemma-4-31b-it', name: 'Gemma 4 31B IT' },
  ];

  it('renders the new chat model row with the selected model details and closed dropdown by default', () => {
    act(() => {
      renderer.root.render(
        <ModelSelector availableModels={mockModels} selectedModelId="gemini-3-flash-preview" onSelectModel={vi.fn()} />,
      );
    });

    const nameEl = renderer.container.querySelector('[data-testid="settings-default-model-name"]');
    expect(nameEl?.textContent).toBe('Gemini 3 Flash Preview');

    expect(screen.getByRole('button', { name: /New chat model/ })).toHaveTextContent('Gemini 3 Flash Preview');

    expect(renderer.container.querySelector('[data-testid="settings-model-dropdown"]')).toBeNull();
  });

  it('uses the registered model name when the selected model is hidden from the list', () => {
    act(() => {
      renderer.root.render(
        <ModelSelector availableModels={mockModels} selectedModelId="gemini-4-hydrogen" onSelectModel={vi.fn()} />,
      );
    });

    expect(renderer.container.querySelector('[data-testid="settings-default-model-name"]')?.textContent).toBe(
      'Gemini 4 Hydrogen',
    );
  });

  it('opens and closes the floating dropdown when clicking the change model button', () => {
    act(() => {
      renderer.root.render(
        <ModelSelector availableModels={mockModels} selectedModelId="gemini-3-flash-preview" onSelectModel={vi.fn()} />,
      );
    });

    const button = renderer.container.querySelector<HTMLButtonElement>('[data-testid="settings-change-model-button"]');
    expect(button).not.toBeNull();

    act(() => {
      fireEvent.click(button!);
    });

    expect(screen.getByTestId('settings-model-dropdown')).toBeInTheDocument();
    expect(screen.getByTestId('settings-model-list-container')).toBeInTheDocument();

    act(() => {
      fireEvent.click(button!);
    });

    expect(screen.queryByTestId('settings-model-dropdown')).toBeNull();
  });

  it('selects a model from the dropdown, calls onSelectModel, and closes the dropdown', () => {
    const onSelectModel = vi.fn();

    act(() => {
      renderer.root.render(
        <ModelSelector
          availableModels={mockModels}
          selectedModelId="gemini-3-flash-preview"
          onSelectModel={onSelectModel}
        />,
      );
    });

    act(() => {
      fireEvent.click(renderer.container.querySelector('[data-testid="settings-change-model-button"]')!);
    });

    const option = screen.getByTestId('settings-model-option-gemini-native:gemma-4-31b-it');
    expect(option).not.toBeNull();

    act(() => {
      fireEvent.click(option!);
    });

    expect(onSelectModel).toHaveBeenCalledWith('gemma-4-31b-it', 'gemini-native');
    expect(screen.queryByTestId('settings-model-dropdown')).toBeNull();
  });

  it('moves focus to search from the keyboard and restores the trigger after selecting', async () => {
    const onSelectModel = vi.fn();
    act(() => {
      renderer.root.render(
        <ModelSelector
          availableModels={mockModels}
          selectedModelId="gemini-3-flash-preview"
          onSelectModel={onSelectModel}
        />,
      );
    });
    const trigger = screen.getByTestId('settings-change-model-button');
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const search = screen.getByRole('combobox');
    expect(search).toHaveFocus();
    fireEvent.change(search, { target: { value: 'gemma' } });
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    expect(search).toHaveAttribute('aria-activedescendant', screen.getByRole('option').id);
    fireEvent.keyDown(search, { key: 'Enter' });

    expect(onSelectModel).toHaveBeenCalledWith('gemma-4-31b-it', 'gemini-native');
    await vi.waitFor(() => expect(trigger).toHaveFocus());
  });

  it('closes the dropdown when clicking outside', async () => {
    act(() => {
      renderer.root.render(
        <div>
          <button type="button" data-testid="outside-element">
            Outside
          </button>
          <ModelSelector
            availableModels={mockModels}
            selectedModelId="gemini-3-flash-preview"
            onSelectModel={vi.fn()}
          />
        </div>,
      );
    });

    act(() => {
      fireEvent.click(renderer.container.querySelector('[data-testid="settings-change-model-button"]')!);
    });

    expect(screen.getByTestId('settings-model-dropdown')).toBeInTheDocument();

    // Radix registers its outside pointer listener after the opening click.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const outside = screen.getByTestId('outside-element');
      fireEvent.pointerDown(outside, { pointerType: 'mouse', button: 0 });
      outside.focus();
      fireEvent.click(outside);
    });

    await vi.waitFor(() => expect(screen.queryByTestId('settings-model-dropdown')).toBeNull());
  });

  it('distinguishes identical model ids across connections and routes each selection to its provider', () => {
    const onSelectModel = vi.fn();
    const model = { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen' };
    act(() => {
      renderer.root.render(
        <ModelSelector
          availableModels={[
            { ...model, apiMode: 'gemini-native' },
            { ...model, apiMode: 'third-party', providerId: 'one', connectionName: 'Office' },
            { ...model, apiMode: 'third-party', providerId: 'two', connectionName: 'Personal' },
          ]}
          selectedModelId={model.id}
          selectedProviderId="two"
          onSelectModel={onSelectModel}
        />,
      );
    });

    const trigger = screen.getByTestId('settings-change-model-button');
    expect(trigger).toHaveTextContent('Personal');
    fireEvent.click(trigger);
    const selected = screen.getByRole('option', { selected: true });
    expect(selected).toHaveAttribute('data-testid', 'settings-model-option-two:gemini-4-hydrogen');
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-activedescendant', selected.id);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Office' } });
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    expect(onSelectModel).toHaveBeenCalledWith(model.id, 'one');

    fireEvent.click(trigger);
    fireEvent.click(screen.getByTestId('settings-model-option-gemini-native:gemini-4-hydrogen'));
    expect(onSelectModel).toHaveBeenLastCalledWith(model.id, 'gemini-native');
  });
});
