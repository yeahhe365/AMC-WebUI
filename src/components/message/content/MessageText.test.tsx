import { act, useState } from 'react';
import { setupProviderTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageText } from './MessageText';
import { createAppSettings } from '@/test/data/factories';
import { useChatStore } from '@/stores/chatStore';
import type { UserMessageCollapseKey } from './userMessageCollapse';

const { mockUseMessageStream } = vi.hoisted(() => ({
  mockUseMessageStream: vi.fn(() => ({
    streamContent: '',
    streamThoughts: '',
  })),
}));

vi.mock('@/components/message/GroundedResponse', () => ({
  GroundedResponse: () => <div data-testid="grounded-response" />,
}));

vi.mock('@/components/message/LazyMarkdownRenderer', () => ({
  LazyMarkdownRenderer: ({ content, contentPreNormalized }: { content: string; contentPreNormalized?: boolean }) => (
    <div data-testid="markdown-renderer" data-pre-normalized={String(Boolean(contentPreNormalized))}>
      {content}
    </div>
  ),
}));

vi.mock('@/components/icons/GoogleSpinner', () => ({
  GoogleSpinner: () => <div data-testid="google-spinner" />,
}));

vi.mock('@/hooks/ui/useSmoothStreaming', () => ({
  useSmoothStreaming: (content: string) => content,
}));

vi.mock('@/hooks/ui/useMessageStream', () => ({
  useMessageStream: mockUseMessageStream,
}));

describe('MessageText', () => {
  const renderer = setupProviderTestRenderer({ providers: { language: 'en' } });

  beforeEach(() => {
    vi.useFakeTimers();
    mockUseMessageStream.mockReturnValue({
      streamContent: '',
      streamThoughts: '',
    });
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('renders grounded response metadata even when the message only contains images', () => {
    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-1',
            role: 'model',
            content: '',
            files: [
              {
                id: 'file-1',
                name: 'grounded-image.png',
                type: 'image/png',
                size: 100,
              },
            ],
            groundingMetadata: {
              groundingChunks: [
                {
                  image: {
                    sourceUri: 'https://example.com/source',
                  },
                },
              ],
            },
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-testid="grounded-response"]')).not.toBeNull();
  });

  it('cancels pending automatic HTML preview when unmounted', () => {
    const onOpenHtmlPreview = vi.fn();
    const loadingMessage = {
      id: 'message-html',
      role: 'model' as const,
      content: '```html\n<div>preview</div>\n```',
      isLoading: true,
      timestamp: new Date('2026-04-21T00:00:00.000Z'),
    };
    const loadedMessage = {
      ...loadingMessage,
      isLoading: false,
    };

    const renderMessage = (message: typeof loadingMessage) => (
      <MessageText
        message={message}
        showThoughts={false}
        appSettings={createAppSettings({ autoOpenHtmlPreview: true, hideThinkingInContext: false })}
        themeId="pearl"
        baseFontSize={16}
        onImageClick={vi.fn()}
        onOpenHtmlPreview={onOpenHtmlPreview}
        expandCodeBlocksByDefault={false}
        isMermaidRenderingEnabled={true}
        isGraphvizRenderingEnabled={true}
        onOpenSidePanel={vi.fn()}
      />
    );

    act(() => {
      renderer.render(renderMessage(loadingMessage));
    });

    act(() => {
      renderer.render(renderMessage(loadedMessage));
    });

    act(() => {
      renderer.unmount();
      vi.advanceTimersByTime(100);
    });

    expect(onOpenHtmlPreview).not.toHaveBeenCalled();
  });

  it('does not auto-open previews for code blocks with non-HTML languages, even when content looks like HTML', () => {
    const onOpenHtmlPreview = vi.fn();
    const loadingMessage = {
      id: 'message-mislabeled-html',
      role: 'model' as const,
      content: '```python\n<div style="display:flex"><span>Ready</span></div>\n```',
      isLoading: true,
      timestamp: new Date('2026-04-21T00:00:00.000Z'),
    };
    const loadedMessage = {
      ...loadingMessage,
      isLoading: false,
    };

    const renderMessage = (message: typeof loadingMessage) => (
      <MessageText
        message={message}
        showThoughts={false}
        appSettings={createAppSettings({ autoOpenHtmlPreview: true, hideThinkingInContext: false })}
        themeId="pearl"
        baseFontSize={16}
        onImageClick={vi.fn()}
        onOpenHtmlPreview={onOpenHtmlPreview}
        expandCodeBlocksByDefault={false}
        isMermaidRenderingEnabled={true}
        isGraphvizRenderingEnabled={true}
        onOpenSidePanel={vi.fn()}
      />
    );

    act(() => {
      renderer.render(renderMessage(loadingMessage));
    });

    act(() => {
      renderer.render(renderMessage(loadedMessage));
    });

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(onOpenHtmlPreview).not.toHaveBeenCalled();
  });

  it('auto-opens previews for code blocks with an explicit html language', () => {
    const onOpenHtmlPreview = vi.fn();
    const loadingMessage = {
      id: 'message-explicit-html',
      role: 'model' as const,
      content: '```html\n<div style="display:flex"><span>Ready</span></div>\n```',
      isLoading: true,
      timestamp: new Date('2026-04-21T00:00:00.000Z'),
    };
    const loadedMessage = {
      ...loadingMessage,
      isLoading: false,
    };

    const renderMessage = (message: typeof loadingMessage) => (
      <MessageText
        message={message}
        showThoughts={false}
        appSettings={createAppSettings({ autoOpenHtmlPreview: true, hideThinkingInContext: false })}
        themeId="pearl"
        baseFontSize={16}
        onImageClick={vi.fn()}
        onOpenHtmlPreview={onOpenHtmlPreview}
        expandCodeBlocksByDefault={false}
        isMermaidRenderingEnabled={true}
        isGraphvizRenderingEnabled={true}
        onOpenSidePanel={vi.fn()}
      />
    );

    act(() => {
      renderer.render(renderMessage(loadingMessage));
    });

    act(() => {
      renderer.render(renderMessage(loadedMessage));
    });

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(onOpenHtmlPreview).toHaveBeenCalledWith('<div style="display:flex"><span>Ready</span></div>', {
      initialTrueFullscreen: false,
      privilege: 'unrestricted',
    });
  });

  it('omits live raw reasoning markup from the visible answer body', () => {
    mockUseMessageStream.mockReturnValue({
      streamContent: 'drafting the answer',
      streamThoughts: '',
    });

    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-raw',
            role: 'model',
            content: '<thinking>',
            isLoading: true,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: true })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-testid="markdown-renderer"]')).toBeNull();
  });

  it('renders only the answer body when raw thinking is embedded in content', () => {
    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-raw-complete',
            role: 'model',
            content: '<thinking>Plan carefully.</thinking>\nFinal answer.',
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={true}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-testid="markdown-renderer"]')?.textContent).toBe('Final answer.');
  });

  it('passes bare standalone HTML documents to ordinary chat as source fences', () => {
    const htmlDocument =
      '<!DOCTYPE html><html><head><title>Transformer 模型深度解析图谱</title><style>:root{--primary:#2563eb}</style></head><body><h1>Transformer</h1></body></html>';

    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-bare-html',
            role: 'model',
            content: htmlDocument,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-testid="markdown-renderer"]')?.textContent).toBe(
      `\`\`\`html\n${htmlDocument}\n\`\`\``,
    );
  });

  it('passes bare HTML fragments to ordinary chat as source fences', () => {
    const htmlFragment = '<div style="display:flex;gap:12px"><span>Ready</span></div>';

    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-html-fragment',
            role: 'model',
            content: htmlFragment,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-testid="markdown-renderer"]')?.textContent).toBe(
      `\`\`\`html\n${htmlFragment}\n\`\`\``,
    );
    expect(
      renderer.container.querySelector('[data-testid="markdown-renderer"]')?.getAttribute('data-pre-normalized'),
    ).toBe('true');
  });

  it('keeps a bare html fragment mislabeled as css fenced (no Live Artifact marker)', () => {
    const htmlFragment =
      '<!-- 核心定义卡片 -->\n<div style="padding:20px;background:#f9fafb"><strong>Transformer</strong></div>';
    const content = `<div style="background:#6d28d9;color:white">前置卡片</div>\n\n\`\`\`css\n${htmlFragment}\n\`\`\``;

    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-bare-fragment',
            role: 'model',
            content,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    const renderedContent = renderer.container.querySelector('[data-testid="markdown-renderer"]')?.textContent;

    // 收紧后:无 LA 标记的裸片段按源码显示(围栏保留)。
    expect(renderedContent).toContain('```css');
  });

  it('transforms image-locate markers into #image-seek links when images are present in session', () => {
    const content =
      '请查看这个图表：<image-locate image="chart.png" box_2d="[100,200,300,400]">关键图表</image-locate>';

    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-image-locate',
            role: 'model',
            content,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    const renderedContent = renderer.container.querySelector('[data-testid="markdown-renderer"]')?.textContent;
    expect(renderedContent).toContain('[关键图表](#image-seek?');
    expect(renderedContent).toContain('file=chart.png');
    expect(renderedContent).toContain('box=100%2C200%2C300%2C400');
  });

  it('preserves locate link conversions alongside OpenUI', () => {
    const content =
      '<div style="color:var(--amc-live-artifact-text)">' +
      '时间为 05:59，<image-locate image="chart.png" box_2d="[100,200,300,400]">关键图表</image-locate>' +
      '</div>';

    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-la-no-locate',
            role: 'model',
            content,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({
            autoOpenHtmlPreview: false,
            hideThinkingInContext: false,
          })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    const renderedContent = renderer.container.querySelector('[data-testid="markdown-renderer"]')?.textContent;
    expect(renderedContent).toContain('#image-seek');
    expect(renderedContent).toContain('file=chart.png');
    expect(renderedContent).not.toContain('#video-seek');
    expect(renderedContent).toContain('05:59');
  });

  it('does not convert timestamps to #video-seek links when only images are present in session', () => {
    useChatStore.setState({
      selectedFiles: [
        {
          id: 'img-1',
          name: 'screenshot.png',
          type: 'image/png',
          size: 1024,
          uploadState: 'active',
        },
      ],
      activeMessages: [],
    });

    const content = '清算将在 05:59 进行。';

    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-image-only-timestamp',
            role: 'model',
            content,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({
            autoOpenHtmlPreview: false,
            hideThinkingInContext: false,
          })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    const renderedContent = renderer.container.querySelector('[data-testid="markdown-renderer"]')?.textContent;
    expect(renderedContent).not.toContain('#video-seek');
    expect(renderedContent).toBe('清算将在 05:59 进行。');
  });

  it('collapses long user messages by default and expands them on request', () => {
    const content = Array.from(
      { length: 10 },
      (_, index) => `Line ${index + 1}: Please inspect this part carefully.`,
    ).join('\n');
    const StatefulMessageText = () => {
      const [expandedUserMessageKeys, setExpandedUserMessageKeys] = useState<Set<UserMessageCollapseKey>>(
        () => new Set(),
      );

      return (
        <MessageText
          message={{
            id: 'message-long-user',
            role: 'user',
            content,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
          userMessageCollapse={{
            expandedUserMessageKeys,
            onToggleUserMessageExpanded: (key) => {
              setExpandedUserMessageKeys((expandedKeys) => {
                const nextExpandedKeys = new Set(expandedKeys);
                if (nextExpandedKeys.has(key)) {
                  nextExpandedKeys.delete(key);
                } else {
                  nextExpandedKeys.add(key);
                }
                return nextExpandedKeys;
              });
            },
          }}
        />
      );
    };

    act(() => {
      renderer.render(<StatefulMessageText />);
    });

    const collapseRegion = renderer.container.querySelector('[data-user-message-collapsed="true"]');
    const toggle = renderer.container.querySelector<HTMLButtonElement>('[aria-label="Expand"]');

    expect(collapseRegion).toBeInTheDocument();
    expect(toggle).toBeInTheDocument();
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(toggle?.textContent).toContain('Expand');

    act(() => {
      toggle?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(renderer.container.querySelector('[data-user-message-collapsed="false"]')).toBeInTheDocument();
    expect(renderer.container.querySelector<HTMLButtonElement>('[aria-label="Collapse"]')?.textContent).toContain(
      'Collapse',
    );
  });

  it('keeps long user messages expanded when controlled state is restored after remount', () => {
    const content = Array.from(
      { length: 10 },
      (_, index) => `Line ${index + 1}: Keep this expanded after virtualization remounts.`,
    ).join('\n');
    const onToggleUserMessageExpanded = vi.fn();

    const renderMessage = (expandedUserMessageKeys: ReadonlySet<UserMessageCollapseKey>) => (
      <MessageText
        message={{
          id: 'message-long-user-controlled',
          role: 'user',
          content,
          timestamp: new Date('2026-04-21T00:00:00.000Z'),
        }}
        showThoughts={false}
        appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
        themeId="pearl"
        baseFontSize={16}
        onImageClick={vi.fn()}
        onOpenHtmlPreview={vi.fn()}
        expandCodeBlocksByDefault={false}
        isMermaidRenderingEnabled={true}
        isGraphvizRenderingEnabled={true}
        onOpenSidePanel={vi.fn()}
        userMessageCollapse={{ expandedUserMessageKeys, onToggleUserMessageExpanded }}
      />
    );

    act(() => {
      renderer.render(renderMessage(new Set()));
    });

    const toggle = renderer.container.querySelector<HTMLButtonElement>('[aria-label="Expand"]');

    act(() => {
      toggle?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const collapseKey = onToggleUserMessageExpanded.mock.calls[0]?.[0];
    expect(collapseKey).toMatch(/^message-long-user-controlled:/);

    act(() => {
      renderer.unmount();
      renderer.render(renderMessage(new Set([collapseKey])));
    });

    expect(renderer.container.querySelector('[data-user-message-collapsed="false"]')).toBeInTheDocument();
    expect(renderer.container.querySelector<HTMLButtonElement>('[aria-label="Collapse"]')).toBeInTheDocument();
  });

  it('does not collapse long model messages', () => {
    const content = Array.from({ length: 10 }, (_, index) => `Line ${index + 1}: Full assistant response.`).join('\n');

    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'message-long-model',
            role: 'model',
            content,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-user-message-collapsed]')).not.toBeInTheDocument();
    expect(renderer.container.querySelector('[aria-label="Expand"]')).not.toBeInTheDocument();
  });

  it('renders thinking indicator text without a spinner when loading with no content', () => {
    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'loading-model',
            role: 'model',
            content: '',
            isLoading: true,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings({ autoOpenHtmlPreview: false, hideThinkingInContext: false })}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    expect(renderer.container.textContent).toContain('Thinking...');
    expect(renderer.container.querySelector('[data-testid="google-spinner"]')).toBeNull();
  });

  it('renders raw text directly without directive badge for user message', () => {
    const directiveContent =
      '【Live Artifacts 现代化可视化排版指令】\n请为以下内容应用设计：\n用户需求如下：\n帮我分析一下这个项目';
    act(() => {
      renderer.render(
        <MessageText
          message={{
            id: 'user-la-message',
            role: 'user',
            content: directiveContent,
            isLoading: false,
            timestamp: new Date('2026-04-21T00:00:00.000Z'),
          }}
          showThoughts={false}
          appSettings={createAppSettings()}
          themeId="pearl"
          baseFontSize={16}
          onImageClick={vi.fn()}
          onOpenHtmlPreview={vi.fn()}
          expandCodeBlocksByDefault={false}
          isMermaidRenderingEnabled={true}
          isGraphvizRenderingEnabled={true}
          onOpenSidePanel={vi.fn()}
        />,
      );
    });

    const badge = renderer.container.querySelector('[data-testid="live-artifacts-directive-badge"]');
    expect(badge).toBeNull();
    expect(renderer.container.textContent).toContain('【Live Artifacts 现代化可视化排版指令】');
    expect(renderer.container.textContent).toContain('帮我分析一下这个项目');
  });
});
