import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SelectionAskModelSection } from './SelectionAskModelSection';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { GEMINI_PROVIDER_ID, type ModelOption } from '@/types';
import { I18nProvider } from '@/contexts/I18nContext';

describe('SelectionAskModelSection', () => {
  const availableModels: ModelOption[] = [
    { id: 'gemini-3.1-pro', name: 'Gemini 3.1 Pro' },
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
    { id: 'imagen-3.0-generate-002', name: 'Imagen 3' },
    { id: 'gemini-2.5-flash-tts', name: 'Gemini TTS' },
    { id: 'gemini-3.5-transcribe', name: 'Gemini Transcribe' },
  ];

  it('returns focus on Escape and selection, and lets Tab move on to the next setting', () => {
    const onUpdate = vi.fn();
    render(
      <I18nProvider>
        <SelectionAskModelSection
          settings={DEFAULT_APP_SETTINGS}
          onUpdate={onUpdate}
          availableModels={availableModels}
        />
        <button type="button">Next setting</button>
      </I18nProvider>,
    );
    const trigger = screen.getByRole('button', { name: /划词询问模型|Selection Ask Model/i });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const list = screen.getByRole('listbox');
    expect(list).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-controls', list.id);
    fireEvent.keyDown(list, { key: 'Escape' });
    expect(trigger).toHaveFocus();
    expect(onUpdate).not.toHaveBeenCalled();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('option', { name: /Gemini 2.5 Flash/ }));
    expect(trigger).toHaveFocus();
    expect(onUpdate).toHaveBeenCalledOnce();

    fireEvent.click(trigger);
    const next = screen.getByRole('button', { name: 'Next setting' });
    fireEvent.blur(screen.getByRole('listbox'), { relatedTarget: next });
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('filters out image generation, TTS, and transcribe models from the selection picker', () => {
    const handleUpdate = vi.fn();
    render(
      <I18nProvider>
        <SelectionAskModelSection
          settings={{
            ...DEFAULT_APP_SETTINGS,
            selectionAskModelId: 'gemini-3.1-pro',
          }}
          onUpdate={handleUpdate}
          availableModels={availableModels}
        />
      </I18nProvider>,
    );

    // Open dropdown
    const button = screen.getByRole('button', { name: /划词提问模型|Selection Ask Model/i });
    fireEvent.click(button);

    // Verify valid text models are present
    expect(screen.getAllByText('Gemini 3.1 Pro').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Gemini 2.5 Flash')).toBeInTheDocument();

    // Verify non-text models are excluded
    expect(screen.queryByText('Imagen 3')).not.toBeInTheDocument();
    expect(screen.queryByText('Gemini TTS')).not.toBeInTheDocument();
    expect(screen.queryByText('Gemini Transcribe')).not.toBeInTheDocument();
  });

  it('keeps a registered Gemini selection available after it is removed from the default list', () => {
    render(
      <I18nProvider>
        <SelectionAskModelSection
          settings={{
            ...DEFAULT_APP_SETTINGS,
            selectionAskModelId: 'gemini-4-hydrogen',
            selectionAskProviderId: GEMINI_PROVIDER_ID,
          }}
          onUpdate={vi.fn()}
          availableModels={availableModels}
        />
      </I18nProvider>,
    );

    expect(screen.getByRole('button', { name: /划词提问模型|Selection Ask Model/i })).toHaveTextContent(
      'Gemini 4 Hydrogen',
    );
    expect(screen.queryByText(/Selection Ask model unavailable|划词询问模型不可用/)).not.toBeInTheDocument();
  });
});
