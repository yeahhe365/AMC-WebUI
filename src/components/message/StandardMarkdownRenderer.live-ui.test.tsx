import { fireEvent, waitFor } from '@testing-library/react';
import { setupTestRenderer } from '@/test/render/renderer';
import { describe, expect, it, vi } from 'vitest';
import {
  renderStandardMarkdown,
  type StandardMarkdownRendererTestProps,
} from '@/test/message/standardMarkdownRenderer';

describe('StandardMarkdownRenderer OpenUI', () => {
  const renderer = setupTestRenderer();
  const renderMarkdown = (props: StandardMarkdownRendererTestProps) => renderStandardMarkdown(renderer.root, props);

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

  it('falls back to the fenced source for an invalid finished OpenUI program', async () => {
    const source = 'root = Answer([missing])';
    renderMarkdown({
      content: `\`\`\`openui-lang\n${source}\n\`\`\``,
      allowOpenUi: true,
    });

    await waitFor(() => expect(renderer.container.querySelector('pre code')?.textContent).toContain(source));
    expect(renderer.container.querySelector('[data-openui-answer]')).toBeNull();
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

  it('keeps syntax highlighting stable during streaming to prevent visual flash on completion', () => {
    renderMarkdown({ content: '```js\nconst value = 1;\n```', isLoading: true });

    expect(renderer.container.querySelector('.hljs-keyword')).not.toBeNull();
  });

  it('retains syntax highlighting when streaming is complete', () => {
    renderMarkdown({ content: '```js\nconst value = 1;\n```', isLoading: false });

    expect(renderer.container.querySelector('.hljs-keyword')).not.toBeNull();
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
