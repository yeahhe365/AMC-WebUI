import { act, type JSX } from 'react';
import { createTestRenderer } from '@/test/render/renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

type MockIntersectionObserverInstance = {
  observe: (target: Element) => void;
  disconnect: () => void;
  unobserve: (target: Element) => void;
  trigger: (isIntersecting?: boolean) => void;
};

const installMockIntersectionObserver = () => {
  const originalIntersectionObserver = globalThis.IntersectionObserver;
  const instances: MockIntersectionObserverInstance[] = [];

  class MockIntersectionObserver implements MockIntersectionObserverInstance {
    private readonly callback: IntersectionObserverCallback;
    private readonly targets = new Set<Element>();

    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback;
      instances.push(this);
    }

    observe = (target: Element) => {
      this.targets.add(target);
    };

    disconnect = () => {
      this.targets.clear();
    };

    unobserve = (target: Element) => {
      this.targets.delete(target);
    };

    trigger = (isIntersecting = true) => {
      const entries = Array.from(this.targets).map(
        (target) =>
          ({
            isIntersecting,
            intersectionRatio: isIntersecting ? 1 : 0,
            target,
          }) as IntersectionObserverEntry,
      );

      this.callback(entries, this as unknown as IntersectionObserver);
    };
  }

  (globalThis as typeof globalThis & { IntersectionObserver?: typeof IntersectionObserver }).IntersectionObserver =
    MockIntersectionObserver as unknown as typeof IntersectionObserver;

  return {
    instances,
    restore: () => {
      if (originalIntersectionObserver) {
        globalThis.IntersectionObserver = originalIntersectionObserver;
      } else {
        delete (globalThis as Partial<typeof globalThis>).IntersectionObserver;
      }
    },
  };
};

const renderIntoDom = (ui: JSX.Element) => {
  const root = createTestRenderer();

  act(() => {
    root.render(ui);
  });

  return { container: root.container };
};

afterEach(() => {
  vi.resetModules();
  vi.doUnmock('./MermaidBlock');
  vi.doUnmock('./GraphvizBlock');
});

describe('lazy diagram loading', () => {
  it('defers MermaidBlock import until the diagram preview enters the viewport', async () => {
    const { instances, restore } = installMockIntersectionObserver();
    let mermaidImported = false;

    vi.doMock('./MermaidBlock', () => {
      mermaidImported = true;
      return {
        MermaidBlock: () => <div>Mermaid preview loaded</div>,
      };
    });

    try {
      const { StandardMarkdownRenderer } = await import('@/components/message/StandardMarkdownRenderer');
      const { container } = renderIntoDom(
        <StandardMarkdownRenderer
          content={'```mermaid\ngraph TD\n  A --> B\n```'}
          isLoading={false}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled
          isGraphvizRenderingEnabled
          themeId="pearl"
          onOpenSidePanel={vi.fn()}
        />,
      );

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mermaidImported).toBe(false);
      expect(instances).toHaveLength(1);

      act(() => {
        instances[0].trigger(true);
      });

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mermaidImported).toBe(true);
      expect(container).toHaveTextContent('Mermaid preview loaded');
    } finally {
      restore();
    }
  }, 15_000);

  it('defers GraphvizBlock import until the diagram preview enters the viewport', async () => {
    const { instances, restore } = installMockIntersectionObserver();
    let graphvizImported = false;

    vi.doMock('./GraphvizBlock', () => {
      graphvizImported = true;
      return {
        GraphvizBlock: () => <div>Graphviz preview loaded</div>,
      };
    });

    try {
      const { StandardMarkdownRenderer } = await import('@/components/message/StandardMarkdownRenderer');
      const { container } = renderIntoDom(
        <StandardMarkdownRenderer
          content={'```dot\ndigraph G {\n  A -> B;\n}\n```'}
          isLoading={false}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled
          isGraphvizRenderingEnabled
          themeId="pearl"
          onOpenSidePanel={vi.fn()}
        />,
      );

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(graphvizImported).toBe(false);
      expect(instances).toHaveLength(1);

      act(() => {
        instances[0].trigger(true);
      });

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(graphvizImported).toBe(true);
      expect(container).toHaveTextContent('Graphviz preview loaded');
    } finally {
      restore();
    }
  }, 15_000);
});
