import { act } from 'react';
import { setupTestRenderer } from '@/test/render/renderer';
import { describe, expect, it, vi } from 'vitest';
import { HtmlPreviewHeader } from './HtmlPreviewHeader';

describe('HtmlPreviewHeader', () => {
  const renderer = setupTestRenderer();

  it('disables screenshot until the preview reports ready', () => {
    act(() => {
      renderer.root.render(
        <HtmlPreviewHeader
          title="Preview"
          scale={1}
          isTrueFullscreen={false}
          isPreviewReady={false}
          isScreenshotting={false}
          minZoom={0.25}
          maxZoom={3}
          onZoomIn={vi.fn()}
          onZoomOut={vi.fn()}
          onRefresh={vi.fn()}
          onDownload={vi.fn()}
          onScreenshot={vi.fn()}
          onToggleFullscreen={vi.fn()}
          onClose={vi.fn()}
        />,
      );
    });

    const screenshotButton = Array.from(renderer.container.querySelectorAll('button')).find(
      (button) => button.getAttribute('title') === 'Screenshot',
    );

    expect(screenshotButton).not.toBeUndefined();
    expect((screenshotButton as HTMLButtonElement).disabled).toBe(true);
  });

  it('allows the preview toolbar to wrap on phones while keeping a compact desktop row', () => {
    act(() => {
      renderer.root.render(
        <HtmlPreviewHeader
          title="Preview"
          scale={1}
          isTrueFullscreen={false}
          isPreviewReady={true}
          isScreenshotting={false}
          minZoom={0.25}
          maxZoom={3}
          onZoomIn={vi.fn()}
          onZoomOut={vi.fn()}
          onRefresh={vi.fn()}
          onDownload={vi.fn()}
          onScreenshot={vi.fn()}
          onToggleFullscreen={vi.fn()}
          onClose={vi.fn()}
        />,
      );
    });

    const header = renderer.container.querySelector('header');
    expect(header).toHaveClass('flex-wrap', 'sm:flex-nowrap', 'sm:min-h-[45px]');
  });

  it('labels unrestricted demos distinctly from Live Artifact previews', () => {
    act(() => {
      renderer.root.render(
        <HtmlPreviewHeader
          title="Reaction Timer"
          privilege="unrestricted"
          scale={1}
          isTrueFullscreen={false}
          isPreviewReady={true}
          isScreenshotting={false}
          minZoom={0.25}
          maxZoom={3}
          onZoomIn={vi.fn()}
          onZoomOut={vi.fn()}
          onRefresh={vi.fn()}
          onDownload={vi.fn()}
          onScreenshot={vi.fn()}
          onToggleFullscreen={vi.fn()}
          onClose={vi.fn()}
        />,
      );
    });

    expect(renderer.container.textContent).toContain('Reaction Timer');
    expect(renderer.container.textContent).toContain('Unrestricted demo');
    expect(renderer.container.textContent).not.toContain('React App');
  });

  it('adds visible keyboard focus styles to the close action', () => {
    act(() => {
      renderer.root.render(
        <HtmlPreviewHeader
          title="Preview"
          scale={1}
          isTrueFullscreen={false}
          isPreviewReady={true}
          isScreenshotting={false}
          minZoom={0.25}
          maxZoom={3}
          onZoomIn={vi.fn()}
          onZoomOut={vi.fn()}
          onRefresh={vi.fn()}
          onDownload={vi.fn()}
          onScreenshot={vi.fn()}
          onToggleFullscreen={vi.fn()}
          onClose={vi.fn()}
        />,
      );
    });

    const closeButton = Array.from(renderer.container.querySelectorAll('button')).find(
      (button) => button.getAttribute('title') === 'Close',
    );

    expect(closeButton?.className).toContain('focus-visible:ring-2');
  });

  it('renders mode switch and triggers onViewModeChange', () => {
    const onViewModeChange = vi.fn();
    act(() => {
      renderer.root.render(
        <HtmlPreviewHeader
          title="Preview"
          scale={1}
          isTrueFullscreen={false}
          isPreviewReady={true}
          isScreenshotting={false}
          minZoom={0.25}
          maxZoom={3}
          viewMode="preview"
          onViewModeChange={onViewModeChange}
          onZoomIn={vi.fn()}
          onZoomOut={vi.fn()}
          onRefresh={vi.fn()}
          onDownload={vi.fn()}
          onScreenshot={vi.fn()}
          onToggleFullscreen={vi.fn()}
          onClose={vi.fn()}
        />,
      );
    });

    const codeTab = Array.from(renderer.container.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Code') || button.textContent?.includes('源码'),
    );
    expect(codeTab).toBeDefined();
    act(() => {
      codeTab?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onViewModeChange).toHaveBeenCalledWith('code');
  });

  it('renders device switcher in preview mode and triggers onDeviceModeChange', () => {
    const onDeviceModeChange = vi.fn();
    act(() => {
      renderer.root.render(
        <HtmlPreviewHeader
          title="Preview"
          scale={1}
          isTrueFullscreen={false}
          isPreviewReady={true}
          isScreenshotting={false}
          minZoom={0.25}
          maxZoom={3}
          viewMode="preview"
          deviceMode="desktop"
          onDeviceModeChange={onDeviceModeChange}
          onZoomIn={vi.fn()}
          onZoomOut={vi.fn()}
          onRefresh={vi.fn()}
          onDownload={vi.fn()}
          onScreenshot={vi.fn()}
          onToggleFullscreen={vi.fn()}
          onClose={vi.fn()}
        />,
      );
    });

    const mobileButton = Array.from(renderer.container.querySelectorAll('button')).find(
      (button) =>
        button.getAttribute('title')?.includes('Mobile') ||
        button.getAttribute('title')?.includes('移动端') ||
        button.getAttribute('title')?.includes('375px'),
    );
    expect(mobileButton).toBeDefined();
    act(() => {
      mobileButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onDeviceModeChange).toHaveBeenCalledWith('mobile');
  });
});
