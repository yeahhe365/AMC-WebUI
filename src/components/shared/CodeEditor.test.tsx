import { act } from 'react';
import { waitFor } from '@testing-library/react';
import { EditorView } from '@uiw/react-codemirror';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logService } from '@/services/logService';
import { createDeferred, setupTestRenderer } from '@/test/render/renderer';
import { CodeEditor, getLanguageExtension } from './CodeEditor';

describe('CodeEditor getLanguageExtension', () => {
  it.each([
    ['typescript', ['javascript', 'js', 'jsx', 'ts', 'typescript', 'tsx', 'mjs', 'cjs', 'node']],
    ['python', ['python', 'py', 'py3']],
    ['json', ['json', 'jsonc']],
    ['html', ['html', 'htm', 'HTML', 'language-html', '.html', '  LANGUAGE-.Html  ']],
    ['css', ['css', 'scss', 'less']],
    ['markdown', ['markdown', 'md']],
    ['xml', ['xml', 'svg']],
    ['sql', ['sql', 'mysql', 'pgsql', 'postgres', 'postgresql', 'sqlite']],
    ['cpp', ['cpp', 'c', 'c++', 'cc', 'cxx', 'h', 'hpp']],
    ['rust', ['rust', 'rs']],
    ['java', ['java']],
    ['php', ['php']],
    ['yaml', ['yaml', 'yml']],
    ['go', ['go', 'golang']],
  ] as const)('loads %s for all its aliases', async (language, aliases) => {
    for (const alias of aliases) {
      expect(await getLanguageExtension(alias), alias).toMatchObject({ language: { name: language } });
    }
  });

  it('returns null for unsupported or plain text languages', async () => {
    for (const language of ['plaintext', 'txt', 'unknown-lang-xyz', '']) {
      expect(await getLanguageExtension(language)).toBeNull();
    }
  });
});

describe('CodeEditor component', () => {
  const renderer = setupTestRenderer();
  const renderEditor = (language: string, readOnly = false) => {
    renderer.render(<CodeEditor value="hello" onChange={vi.fn()} language={language} readOnly={readOnly} />);
    return renderer.container.querySelector<HTMLElement>('.cm-content')!;
  };

  afterEach(() => {
    vi.doUnmock('@codemirror/lang-python');
  });

  it('renders read-only content immediately and applies highlighting in place', async () => {
    const editor = renderEditor('html', true);
    expect(editor).toHaveTextContent('hello');
    expect(editor).toHaveAttribute('contenteditable', 'false');
    expect(editor).not.toHaveAttribute('data-language');
    await act(() => vi.dynamicImportSettled());
    expect(editor).toHaveAttribute('data-language', 'html');
  });

  it('keeps focus, edits and selection when the language support arrives', async () => {
    const editor = renderEditor('python');
    const view = EditorView.findFromDOM(editor)!;
    act(() => {
      view.focus();
      view.dispatch({ changes: { from: 5, insert: '!' }, selection: { anchor: 6 } });
    });
    await act(() => vi.dynamicImportSettled());
    expect(editor).toHaveAttribute('data-language', 'python');
    expect(editor).toHaveFocus();
    expect(view.state.doc.toString()).toBe('hello!');
    expect(view.state.selection.main.head).toBe(6);
  });

  it('ignores language support that arrives after switching languages', async () => {
    const pending = createDeferred();
    const started = createDeferred();
    vi.doMock('@codemirror/lang-python', async (importOriginal) => {
      started.resolve();
      await pending.promise;
      return importOriginal();
    });
    const editor = renderEditor('py');
    try {
      await started.promise;
      renderEditor('json');
      await waitFor(() => expect(editor).toHaveAttribute('data-language', 'json'));
    } finally {
      pending.resolve();
      await act(() => vi.dynamicImportSettled());
    }
    expect(editor).toHaveAttribute('data-language', 'json');
    renderEditor('text');
    expect(editor).not.toHaveAttribute('data-language');
  });

  it('leaves plain text editable when the requested language fails to load', async () => {
    vi.doMock('@codemirror/lang-python', () => {
      throw new Error('Language chunk unavailable');
    });
    const editor = renderEditor('json');
    await act(() => vi.dynamicImportSettled());
    expect(editor).toHaveAttribute('data-language', 'json');
    renderEditor('python');
    await act(() => vi.dynamicImportSettled());
    expect(logService.warn).toHaveBeenCalledWith('Failed to load editor language support', expect.anything());
    expect(editor).not.toHaveAttribute('data-language');
    expect(editor).toHaveAttribute('contenteditable', 'true');
    expect(editor).toHaveTextContent('hello');
  });
});
