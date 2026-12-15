import { act, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setupTestRenderer } from '@/test/render/renderer';
import { StandardMarkdownRenderer } from '@/components/message/StandardMarkdownRenderer';
import { clearCodeBlockExpandedCache } from '@/hooks/ui/useCodeBlock';

// jsdom reports scrollHeight as 0, so a long code block would never measure as
// overflowing and the expand control would never render. Mock the measurement
// on Element.prototype (where jsdom actually defines it) so every <pre> reports
// enough height to cross the 320px collapse threshold (useCodeBlock
// COLLAPSE_THRESHOLD_PX).
const SCROLL_HEIGHT_VALUE = 500;

const originalScrollHeightDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight');

const LONG_CODE_BLOCK = `\`\`\`js
function longFunction() {
  const values = [];
  for (let i = 0; i < 200; i++) {
    values.push(i * i);
  }
  return values.reduce((sum, value) => sum + value, 0);
}

function anotherLongFunction() {
  const result = [];
  for (let i = 0; i < 200; i++) {
    result.push({ index: i, label: 'item-' + i, squared: i * i, cubed: i * i * i });
  }
  return result;
}

const data = anotherLongFunction();
console.log(data.length, longFunction());
\`\`\``;

type StandardMarkdownRendererProps = ComponentProps<typeof StandardMarkdownRenderer>;

const baseProps: StandardMarkdownRendererProps = {
  content: LONG_CODE_BLOCK,
  isLoading: false,
  onImageClick: vi.fn(),
  onOpenHtmlPreview: vi.fn(),
  expandCodeBlocksByDefault: false,
  isMermaidRenderingEnabled: false,
  isGraphvizRenderingEnabled: false,
  themeId: 'pearl',
  onOpenSidePanel: vi.fn(),
};

describe('MarkdownRendererCore CodeBlock remount regression', () => {
  const renderer = setupTestRenderer();

  beforeEach(() => {
    clearCodeBlockExpandedCache();
    Object.defineProperty(Element.prototype, 'scrollHeight', {
      configurable: true,
      get: () => SCROLL_HEIGHT_VALUE,
    });
  });

  afterEach(() => {
    if (originalScrollHeightDescriptor) {
      Object.defineProperty(Element.prototype, 'scrollHeight', originalScrollHeightDescriptor);
    }
  });

  const collapseButton = () => renderer.container.querySelector<HTMLElement>('.code-block-expand-overlay button');

  const renderBlock = (props: StandardMarkdownRendererProps) => {
    act(() => {
      renderer.render(<StandardMarkdownRenderer {...props} />);
    });
  };

  it('keeps the code block expanded when the same content re-renders with fresh callback identities', () => {
    renderBlock({ ...baseProps });

    // The block measures as overflowing and is collapsed, so the expand overlay
    // renders with no button yet.
    expect(collapseButton()).toBeNull();

    act(() => {
      renderer.container.querySelector<HTMLElement>('.code-block-expand-overlay')!.click();
    });

    // Expanding mounts a collapse button.
    expect(collapseButton()).not.toBeNull();

    // Simulate the background churn that previously caused a remount: same
    // content, but every callback prop is a fresh identity (a new useChat
    // render with an unchanged chatState object produces this).
    renderBlock({ ...baseProps, onImageClick: vi.fn(), onOpenHtmlPreview: vi.fn(), onOpenSidePanel: vi.fn() });

    // The collapse button must survive the rerender — a remount would reset
    // useCodeBlock's expandedOverride back to null and collapse the block.
    expect(collapseButton()).not.toBeNull();
  });

  it('still collapses the block when the collapse button is clicked', () => {
    renderBlock({ ...baseProps });

    act(() => {
      renderer.container.querySelector<HTMLElement>('.code-block-expand-overlay')!.click();
    });

    expect(collapseButton()).not.toBeNull();

    act(() => {
      collapseButton()!.click();
    });

    // Collapsing removes the button again (the overlay is now a plain gradient).
    expect(collapseButton()).toBeNull();
  });

  it('keeps separate expansion keys for streamed sections when reopened as history', () => {
    const content = `${LONG_CODE_BLOCK}\n\n${'a'.repeat(600)}\n\n${LONG_CODE_BLOCK}`;
    const props = { ...baseProps, content, messageId: 'stream' };
    renderBlock({ ...props, isLoading: true });
    const overlays = () => renderer.container.querySelectorAll<HTMLElement>('.code-block-expand-overlay');
    expect(overlays()).toHaveLength(2);
    act(() => overlays()[1].click());
    renderBlock({ ...props, content: `${content}\n\nMore`, isLoading: true });
    renderBlock(props);
    act(() => renderer.render(null));
    renderBlock(props);
    expect(overlays()[0].querySelector('button')).toBeNull();
    expect(overlays()[1].querySelector('button')).not.toBeNull();
  });

  it('persists expanded state across unmount and remount (virtual list scrolling simulation)', () => {
    renderBlock({ ...baseProps, messageId: 'test-message-1' });

    expect(collapseButton()).toBeNull();

    act(() => {
      renderer.container.querySelector<HTMLElement>('.code-block-expand-overlay')!.click();
    });

    expect(collapseButton()).not.toBeNull();

    // Unmount the component (simulate Virtuoso virtual list scrolling item out of view)
    act(() => {
      renderer.render(<div data-testid="offscreen" />);
    });
    expect(collapseButton()).toBeNull();

    // Remount the component (simulate scrolling back into view)
    renderBlock({ ...baseProps, messageId: 'test-message-1' });
    expect(collapseButton()).not.toBeNull();

    // Now click collapse button
    act(() => {
      collapseButton()!.click();
    });
    expect(collapseButton()).toBeNull();

    // Unmount and remount again
    act(() => {
      renderer.render(<div data-testid="offscreen" />);
    });
    expect(collapseButton()).toBeNull();

    renderBlock({ ...baseProps, messageId: 'test-message-1' });
    // It should remain collapsed
    expect(collapseButton()).toBeNull();
  });
});
