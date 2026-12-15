import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/render/providerRenderer';
import { ApiKeyInput } from './ApiKeyInput';

function TestInput({ initial = null }: { initial?: string | null }) {
  const [value, setValue] = useState(initial);
  return <ApiKeyInput apiKey={value} setApiKey={setValue} label="Keys" />;
}

describe('ApiKeyInput', () => {
  it('splits at Enter, keeps the caret on the new line and merges on Backspace', () => {
    renderWithProviders(<TestInput initial="firstsecond" />);
    const first = screen.getByLabelText<HTMLInputElement>('Keys');
    first.setSelectionRange(5, 5);
    fireEvent.keyDown(first, { key: 'Enter' });
    const second = screen.getByLabelText<HTMLInputElement>('Keys 2');
    expect(first).toHaveValue('first');
    expect(second).toHaveValue('second');
    expect(second).toHaveFocus();
    expect(second.selectionStart).toBe(0);
    fireEvent.keyDown(second, { key: 'Backspace' });
    expect(first).toHaveValue('firstsecond');
    expect(first).toHaveFocus();
    expect(first.selectionStart).toBe(5);
  });

  it('preserves pasted lines and the selection boundaries, masking every row by default', () => {
    renderWithProviders(<TestInput initial="a-b" />, { language: 'en' });
    const first = screen.getByLabelText<HTMLInputElement>('Keys');
    first.setSelectionRange(1, 2);
    fireEvent.paste(first, { clipboardData: { getData: () => 'one\r\ntwo' } });
    const second = screen.getByLabelText<HTMLInputElement>('Keys 2');
    expect(first).toHaveAttribute('type', 'password');
    expect(second).toHaveAttribute('type', 'password');
    expect(second).toHaveFocus();
    expect(second.selectionStart).toBe(3);
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    const editor = screen.getByLabelText('Keys');
    expect(editor).toHaveValue('aone\ntwob');
    fireEvent.change(editor, { target: { value: 'a\nb' } });
    fireEvent.blur(editor);
    expect(screen.getByLabelText('Keys')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Keys 2')).toHaveValue('b');
  });
});
