import { fireEvent, waitFor } from '@testing-library/react';
import { setupTestRenderer } from '@/test/render/renderer';
import { describe, expect, it, vi } from 'vitest';
import './blocks/OpenUiAnswerBlock';
import {
  renderStandardMarkdown,
  type StandardMarkdownRendererTestProps,
} from '@/test/message/standardMarkdownRenderer';

describe('StandardMarkdownRenderer OpenUI', () => {
  const renderer = setupTestRenderer();
  const renderMarkdown = (props: StandardMarkdownRendererTestProps) => renderStandardMarkdown(renderer.root, props);

  it('updates follow-up availability without replacing a cached OpenUI answer', async () => {
    const content = '```openui-lang\nroot = Answer([FollowUp("More", "Show details")])\n```';
    const props = { content, allowOpenUi: true };
    const onLiveArtifactFollowUp = vi.fn();
    renderMarkdown(props);
    const button = await waitFor(() => {
      const followUp = renderer.container.querySelector('[data-openui-answer] button');
      expect(followUp).toBeDisabled();
      return followUp!;
    });
    renderMarkdown({ ...props, onLiveArtifactFollowUp });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(onLiveArtifactFollowUp).toHaveBeenCalledWith({
      title: 'More',
      instruction: 'Show details',
      source: 'openui-follow-up',
    });
    renderMarkdown(props);
    expect(button).toBeDisabled();
  });

  it('keeps a placeholder until the initial OpenUI root arrives and recovers when the program completes', async () => {
    const props = { allowOpenUi: true, isLoading: true };
    const start = '```openui-lang\nroot = An';
    renderMarkdown({ ...props, content: start });
    await waitFor(() => expect(renderer.container.querySelector('[data-openui-answer] small:only-child')).toBeTruthy());
    renderMarkdown({ ...props, content: start + 'swer([Text("Done")])' });
    await waitFor(() => expect(renderer.container.querySelector('[data-openui-answer]')).toHaveTextContent('Done'));
    expect(renderer.container.querySelector('[data-openui-answer] small:only-child')).toBeNull();
  });

  it('renders complete OpenUI components while later components are still streaming', async () => {
    renderMarkdown({
      content:
        '```openui-lang\nroot = Answer([metric, next], "Inventory", "Four items are available.")\nmetric = Metric("Items", "4")\nnext = FollowUp("See',
      isLoading: true,
      allowOpenUi: true,
    });

    await waitFor(() => {
      const answer = renderer.container.querySelector('[data-openui-answer="true"]');
      expect(answer?.getAttribute('aria-busy')).toBe('true');
      expect(answer?.querySelector('h3')?.textContent).toBe('Inventory');
      expect(answer?.querySelector('header p')?.textContent).toBe('Four items are available.');
      expect(answer?.textContent).toContain('Items');
    });
    expect(renderer.container.querySelector('pre')).toBeNull();
    expect(renderer.container.textContent).not.toContain('root = Answer');
  });

  it.each([
    'root = Answer([missing])',
    'root = Answer([Text("Summary")])\n**正文需要保留**',
    'root = Answer([item])\n以下是补充说明。\nitem = Text("Summary")',
    'root = Answer([Text("Summary")])\nnext = ',
  ])('retains the source when the finished OpenUI program is invalid: %s', async (source) => {
    renderMarkdown({
      content: `\`\`\`openui-lang\n${source}\n\`\`\``,
      allowOpenUi: true,
    });

    await waitFor(() => expect(renderer.container.querySelector('pre code')?.textContent).toContain(source));
    expect(renderer.container.querySelector('[data-openui-answer]')).toBeNull();
  });

  it('keeps a multiline OpenUI answer and adjacent Markdown when streaming ends', async () => {
    const program = [
      '~~~OpenUI-Lang',
      '// Layout',
      'root = Answer([',
      '  item',
      '])',
      '# Details',
      'item = Text("正文")',
      '// End',
    ].join('\n');
    renderMarkdown({ content: program, allowOpenUi: true, isLoading: true });
    await waitFor(() => expect(renderer.container.querySelector('[data-openui-answer]')).toHaveTextContent('正文'));
    renderMarkdown({ content: program + '\n~~~\n**补充说明**', allowOpenUi: true });
    expect(renderer.container.querySelector('[data-openui-answer]')).toHaveTextContent('正文');
    expect(renderer.container.querySelector('strong')).toHaveTextContent('补充说明');
  });

  it('accepts null placeholders for optional OpenUI header fields', async () => {
    renderMarkdown({
      content: '```openui-lang\nroot = Answer([Metric("Items", "4")], null, "Four items are available.")\n```',
      allowOpenUi: true,
    });

    await waitFor(() => {
      const answer = renderer.container.querySelector('[data-openui-answer]');
      expect(answer?.querySelector('header p')?.textContent).toBe('Four items are available.');
      expect(answer?.querySelector('h3')).toBeNull();
    });
  });

  it('keeps an OpenUI fence as literal code in an ordinary Markdown reply', () => {
    const source = 'root = Answer([Text("Show me the source")])';
    renderMarkdown({ content: `\`\`\`openui-lang\n${source}\n\`\`\`` });

    expect(renderer.container.querySelector('pre code')?.textContent).toContain(source);
    expect(renderer.container.querySelector('[data-openui-answer]')).toBeNull();
  });

  it.each(['amc-live-artifact-html', 'amc-live-artifact-interaction'])(
    'renders retired %s fences as source',
    (language) => {
      const source = language.endsWith('html') ? '<section>Old card</section>' : '{"instruction":"Submit","schema":{}}';
      const content = `\`\`\`${language}\n${source}\n\`\`\``;
      renderMarkdown({ content, allowOpenUi: true });
      expect(renderer.container.querySelector('pre code')?.textContent).toContain(source);
      expect(renderer.container.querySelector('iframe, form, button[title="Open preview"]')).toBeNull();
    },
  );

  it('hides markdown preview affordances when interactive mode is disabled', () => {
    renderMarkdown({
      content: '```html\n<html><body>Hello</body></html>\n```',
      interactiveMode: 'disabled',
    });

    expect(renderer.container.querySelector('[title="Open in Side Panel"]')).toBeNull();
    expect(renderer.container.querySelector('[title="codeFullscreenMonitor"]')).toBeNull();
    expect(renderer.container.querySelector('[title="codeFullscreenModal"]')).toBeNull();
  });

  it('keeps syntax highlighting stable during streaming to prevent visual flash on completion', async () => {
    renderMarkdown({ content: '```js\nconst value = 1;\n```', isLoading: true });

    await waitFor(() => expect(renderer.container.querySelector('.hljs-keyword')).not.toBeNull());
  });

  it('retains syntax highlighting when streaming is complete', async () => {
    renderMarkdown({ content: '```js\nconst value = 1;\n```', isLoading: false });

    await waitFor(() => expect(renderer.container.querySelector('.hljs-keyword')).not.toBeNull());
  });

  it('renders the latest lines of a long fence immediately and highlights the entire block on stop', async () => {
    const body = 'const x = 1;\n'.repeat(100);
    const prefix = `${'a'.repeat(600)}\n\n\`\`\`js\n${body}`;
    renderMarkdown({ content: prefix, isLoading: true });
    await waitFor(() => expect(renderer.container.querySelector('.hljs-keyword')).not.toBeNull());
    const code = renderer.container.querySelector('pre code');
    for (const extra of ['const', 'const y = 2;', 'const y = 2;\n\n', 'const z = 3;']) {
      renderMarkdown({ content: prefix + extra, isLoading: true });
      expect(code?.textContent).toBe(body + extra + (extra.endsWith('\n') ? '' : '\n'));
    }
    renderMarkdown({ content: `${prefix}const z = 3;` });
    expect(code?.querySelectorAll('.hljs-keyword')).toHaveLength(101);
  });

  it('preserves a streaming HTML preview and ends the fence before adjacent Markdown', async () => {
    const onOpenHtmlPreview = vi.fn();
    const body = '<p>example</p>\n'.repeat(90);
    const props = { allowHtml: true, isLoading: true, onOpenHtmlPreview };
    const content = `~~~html\n${body}<b>最新一行</b>`;
    renderMarkdown({ ...props, content });
    await waitFor(() => expect(renderer.container.querySelector('pre .hljs-tag')).not.toBeNull());
    fireEvent.click(renderer.container.querySelector('button[title="Open preview"]')!);
    expect(onOpenHtmlPreview).toHaveBeenCalledWith(`${body}<b>最新一行</b>\n`, expect.any(Object));
    renderMarkdown({ ...props, content: `${content}\n~~~\n**Done**` });
    expect(renderer.container.querySelector('pre code')?.textContent).toBe(`${body}<b>最新一行</b>\n`);
    expect(renderer.container.querySelector('strong')?.textContent).toBe('Done');
  });

  it('keeps CRLF inside code and renders fenced math through the last character', async () => {
    const body = 'x'.repeat(1142);
    renderMarkdown({ content: `\`\`\`text\n${body}\r\nq`, isLoading: true });
    await waitFor(() => expect(renderer.container.querySelector('[data-export-pending]')).toBeNull());
    expect(renderer.container.querySelector('pre code')?.textContent).toBe(`${body}\r\nq\n`);
    const formula = `x${' '.repeat(1138)}\ny_{123}`;
    renderMarkdown({ content: `$x$\n\n\`\`\`math\n${formula}`, isLoading: true });
    await waitFor(() =>
      expect(renderer.container.querySelector('.katex-display annotation')?.textContent).toContain('y_{123}'),
    );
  });

  it.each(['html', 'htm'])(
    'shows %s code as source during and after streaming in ordinary chat, with a manual preview',
    (language) => {
      const onOpenHtmlPreview = vi.fn();
      const prose = 'Here is a standalone HTML file.';
      const partialDocument = '<!DOCTYPE html><html><body><p>Example page';
      const document = `${partialDocument}</p></body></html>`;
      const opening = `${prose}\n\n\`\`\`${language}\n`;
      const props = { allowHtml: true, onOpenHtmlPreview };

      renderMarkdown({ ...props, content: `${opening}${partialDocument}`, isLoading: true });

      expect(renderer.container.querySelector('iframe')).toBeNull();
      expect(renderer.container.querySelector('pre code')?.textContent?.trim()).toBe(partialDocument);

      renderMarkdown({ ...props, content: `${opening}${document}\n\`\`\`` });

      expect(renderer.container.querySelector('p')?.textContent).toBe(prose);
      expect(renderer.container.querySelector('pre code')?.textContent?.trim()).toBe(document);
      expect(renderer.container.querySelector('iframe')).toBeNull();
      expect(onOpenHtmlPreview).not.toHaveBeenCalled();

      const previewButton = renderer.container.querySelector<HTMLButtonElement>('button[title="Open preview"]');
      expect(previewButton).not.toBeNull();
      fireEvent.click(previewButton!);
      expect(onOpenHtmlPreview).toHaveBeenCalledWith(`${document}\n`, expect.any(Object));
    },
  );
});
