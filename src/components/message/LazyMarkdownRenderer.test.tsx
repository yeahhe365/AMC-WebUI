import { act, waitFor } from '@testing-library/react';
import { setupTestRenderer } from '@/test/render/renderer';
import { describe, expect, it, vi } from 'vitest';
import { LazyMarkdownRenderer } from './LazyMarkdownRenderer';
import './StandardMarkdownRenderer';
import './blocks/OpenUiAnswerBlock';

describe('LazyMarkdownRenderer', () => {
  const renderer = setupTestRenderer();

  const renderReply = async (content: string, isLoading: boolean) => {
    await act(async () => {
      renderer.render(
        <LazyMarkdownRenderer
          content={content}
          messageId="reply"
          isLoading={isLoading}
          allowOpenUi
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={false}
          isGraphvizRenderingEnabled={false}
          themeId="pearl"
          onOpenSidePanel={vi.fn()}
        />,
      );
    });
  };

  it('renders math that arrives after the first text without replacing an existing OpenUI card', async () => {
    const intro = 'Inventory summary';
    const card = `${intro}\n\n\`\`\`openui-lang\nroot = Answer([Metric("Items", "4")])\n\`\`\``;
    await renderReply(intro, true);
    await waitFor(() => expect(renderer.container.querySelector('p')).toHaveTextContent(intro));
    const root = renderer.container.firstElementChild;
    await renderReply(card, true);
    await waitFor(() => expect(renderer.container.querySelector('[data-openui-answer]')).toBeInTheDocument());
    const answer = renderer.container.querySelector('[data-openui-answer]');
    await renderReply(`${card}\n\nTotal $2^`, true);
    expect(renderer.container.querySelector('.katex')).toBeNull();
    const formula = `${card}\n\nTotal $2^2 = 4$`;
    await renderReply(formula, true);
    await waitFor(() => expect(renderer.container.querySelector('.katex')).toBeInTheDocument());
    expect(renderer.container.querySelector('[data-openui-answer]')).toBe(answer);
    await renderReply(formula, false);
    expect(renderer.container.firstElementChild).toBe(root);
    expect(renderer.container.querySelector('[data-openui-answer]')).toBe(answer);
    expect(renderer.container.querySelector('.katex')).toBeInTheDocument();
    await waitFor(() => expect(renderer.container.querySelector('[data-export-pending]')).toBeNull());
  });

  it('keeps currency and code as text even after a formula was rendered', async () => {
    await renderReply('Total \\$x^2 = 4\\$', false);
    await waitFor(() => expect(renderer.container.querySelector('.katex')).toBeInTheDocument());
    await renderReply('It costs $5 and $10. Use `$x^2$`.', false);
    expect(renderer.container.querySelector('.katex')).toBeNull();
    expect(renderer.container).toHaveTextContent('It costs $5 and $10. Use $x^2$.');
  });

  it('keeps the same renderer without unmounting when streaming finishes on content with math markers', async () => {
    const mathContent = 'Here is formula: $x^2 + y^2 = z^2$ and more text.';

    await renderReply(mathContent, true);
    await waitFor(() => expect(renderer.container.querySelector('.katex')).toBeInTheDocument());
    const firstElement = renderer.container.firstElementChild;
    await renderReply(mathContent, false);
    expect(renderer.container.firstElementChild).toBe(firstElement);
    expect(renderer.container.querySelector('.katex')).toBeInTheDocument();
  });
});
