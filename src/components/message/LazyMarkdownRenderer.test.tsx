import { act } from 'react';
import { setupTestRenderer } from '@/test/render/renderer';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { LazyMarkdownRenderer } from './LazyMarkdownRenderer';

describe('LazyMarkdownRenderer', () => {
  const renderer = setupTestRenderer();

  beforeAll(async () => {
    await Promise.all([import('./StandardMarkdownRenderer'), import('./MathMarkdownRenderer')]);
  });

  it('keeps the same renderer without unmounting when streaming finishes on content with math markers', async () => {
    const mathContent = 'Here is formula: $x^2 + y^2 = z^2$ and more text.';

    await act(async () => {
      renderer.root.render(
        <LazyMarkdownRenderer
          content={mathContent}
          isLoading={true}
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

    const firstElement = renderer.container.firstElementChild;
    expect(firstElement).not.toBeNull();

    // Stream completes: isLoading flips from true to false
    await act(async () => {
      renderer.root.render(
        <LazyMarkdownRenderer
          content={mathContent}
          isLoading={false}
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

    // Root rendered element should not be unmounted or replaced by raw text fallback
    expect(
      renderer.container.querySelector('.whitespace-pre-wrap.break-words.text-\\[var\\(--theme-text-secondary\\)\\]'),
    ).toBeNull();
  });
});
