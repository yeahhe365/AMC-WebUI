import React, { act } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { setupTestRenderer } from '@/test/render/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScenarioMessageInput } from './ScenarioMessageInput';
import { ScenarioEditor } from '@/components/scenarios/ScenarioEditor';

const { mockSettingsState } = vi.hoisted(() => ({
  mockSettingsState: {
    language: 'en',
    appSettings: {
      customShortcuts: {},
    },
  },
}));

vi.mock('@/stores/settingsStore', () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) => selector(mockSettingsState),
}));

describe('ScenarioMessageInput', () => {
  const renderer = setupTestRenderer();

  beforeEach(() => {
    mockSettingsState.appSettings.customShortcuts = {};
  });

  it('uses the configured save/confirm shortcut to add a message', async () => {
    mockSettingsState.appSettings.customShortcuts = {
      'global.saveConfirm': 'alt+enter',
    };

    const onAdd = vi.fn();
    const inputRef = React.createRef<HTMLTextAreaElement>();

    await act(async () => {
      renderer.root.render(
        <ScenarioMessageInput
          role="user"
          setRole={() => {}}
          content="hello"
          setContent={() => {}}
          onAdd={onAdd}
          inputRef={inputRef}
          readOnly={false}
        />,
      );
    });

    const textarea = renderer.container.querySelector('textarea');
    expect(textarea).not.toBeNull();

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', altKey: true, isComposing: true });
    expect(onAdd).not.toHaveBeenCalled();

    await act(async () => {
      textarea?.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          altKey: true,
          bubbles: true,
        }),
      );
    });

    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('validates edits before accepting the configured shortcut and restores the edit button focus', () => {
    mockSettingsState.appSettings.customShortcuts = { 'global.saveConfirm': 'alt+enter' };
    const scenario = { id: 's1', title: 'Draft', messages: [{ id: 'm1', role: 'user' as const, content: 'Hello' }] };
    renderer.render(<ScenarioEditor initialScenario={scenario} onSave={vi.fn()} onDirtyChange={vi.fn()} />);
    const edit = screen.getByRole('button', { name: 'Edit' });
    fireEvent.click(edit);
    const draft = screen.getByRole('textbox', { name: 'Edit' });
    fireEvent.change(draft, { target: { value: '  ' } });
    fireEvent.keyDown(draft, { key: 'Enter', altKey: true });
    expect(screen.getByRole('button', { name: 'Update Message' })).toBeDisabled();
    fireEvent.change(draft, { target: { value: 'Updated' } });
    fireEvent.keyDown(draft, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(draft, { key: 'Enter', altKey: true, isComposing: true });
    fireEvent.keyDown(draft, { key: 'Enter', ctrlKey: true });
    expect(draft).toHaveFocus();
    fireEvent.keyDown(draft, { key: 'Enter', altKey: true });
    expect(screen.getByText('Updated')).toBeVisible();
    expect(edit).toHaveFocus();
    fireEvent.click(edit);
    const reopened = screen.getByRole('textbox', { name: 'Edit' });
    fireEvent.change(reopened, { target: { value: 'Discard this' } });
    fireEvent.keyDown(reopened, { key: 'Escape' });
    expect(edit).toHaveFocus();
    expect(screen.getByText('Updated')).toBeVisible();
  });
});
