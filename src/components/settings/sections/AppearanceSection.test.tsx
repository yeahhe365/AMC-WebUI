import { act } from 'react';
import type { SupportedLanguage } from '@/i18n/languageRegistry';
import { fireEvent, within } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '@/stores/settingsStore';
import { setupStoreStateReset } from '@/test/stores/reset';
import type { AppSettings } from '@/types';
import { AppearanceSection } from './AppearanceSection';

vi.mock('@/components/shared/Tooltip', () => ({
  Tooltip: ({ children, text }: { children: React.ReactNode; text?: string }) => (
    <>
      {children}
      {text && <span className="sr-only">{text}</span>}
    </>
  ),
}));

const settingsFixture: AppSettings = {
  ...useSettingsStore.getState().appSettings,
  themeId: 'system',
  language: 'en',
};

describe('AppearanceSection', () => {
  const renderer = setupTestRenderer();
  setupStoreStateReset();

  const renderAppearanceSection = async ({
    language,
    settings,
    onUpdate = vi.fn(),
  }: {
    language: SupportedLanguage;
    settings?: Partial<AppSettings>;
    onUpdate?: (key: keyof AppSettings, value: AppSettings[keyof AppSettings]) => void;
  }) => {
    await act(async () => {
      useSettingsStore.setState({ language });
      renderer.root.render(<AppearanceSection settings={{ ...settingsFixture, ...settings }} onUpdate={onUpdate} />);
    });
  };

  it('updates translated control labels from the global i18n context', async () => {
    await renderAppearanceSection({ language: 'en' });

    expect(renderer.container.textContent).toContain('Theme');
    expect(renderer.container.textContent).toContain('System');
    expect(renderer.container.textContent).toContain('Reading Font');
    expect(renderer.container.textContent).toContain('Reading Size');
    expect(renderer.container.textContent).toContain('OpenUI Base Size');
    expect(renderer.container.textContent).toContain('base font size of OpenUI replies in chat');
    expect(renderer.container.textContent).toContain('Input Toolbar');
    expect(renderer.container.textContent).toContain('Chat Behavior');
    expect(renderer.container.textContent).toContain('Clipboard & Paste');
    expect(renderer.container.textContent).toContain('Rendering & Preview');
    expect(renderer.container.textContent).toContain('Notifications & Feedback');
    expect(renderer.container.textContent).toContain('Streaming Responses');
    expect(renderer.container.textContent).toContain('Show Translate Button');
    expect(renderer.container.textContent).toContain('Show Paste Button');
    expect(renderer.container.textContent).toContain('Show Clear Input Button');
    expect(renderer.container.textContent).toContain('Preserve Formatting When Copying Selection');
    expect(renderer.container.textContent).not.toContain('Interaction & Display');
    expect(renderer.container.textContent).not.toContain('File Transfer Method');

    act(() => {
      useSettingsStore.setState({ language: 'zh' });
    });

    expect(renderer.container.textContent).toContain('主题');
    expect(renderer.container.textContent).toContain('系统');
    expect(renderer.container.textContent).toContain('阅读字体');
    expect(renderer.container.textContent).toContain('阅读字号');
    expect(renderer.container.textContent).toContain('OpenUI 基础字号');
    expect(renderer.container.textContent).toContain('设置聊天中 OpenUI 回复的基础字号');
    expect(renderer.container.textContent).toContain('输入框工具栏');
    expect(renderer.container.textContent).toContain('对话行为');
    expect(renderer.container.textContent).toContain('剪贴板与粘贴');
    expect(renderer.container.textContent).toContain('渲染与预览');
    expect(renderer.container.textContent).toContain('通知与反馈');
    expect(renderer.container.textContent).toContain('流式输出');
    expect(renderer.container.textContent).toContain('显示翻译按钮');
    expect(renderer.container.textContent).toContain('显示粘贴按钮');
    expect(renderer.container.textContent).toContain('显示清空输入框按钮');
    expect(renderer.container.textContent).toContain('复制选区时保留格式');
    expect(renderer.container.textContent).not.toContain('交互与显示');
    expect(renderer.container.textContent).not.toContain('文件传输方式');
  });

  it('does not render the legacy tap-to-send reply toggle', async () => {
    await renderAppearanceSection({
      language: 'zh',
      settings: {
        isSuggestionsEnabled: true,
        isAutoSendOnSuggestionClick: true,
      },
    });

    expect(renderer.container.textContent).not.toContain('点按回复即发');
    expect(renderer.container.textContent).not.toContain('Tap to Send Reply');
  });

  it('updates the custom Live Artifacts font size', async () => {
    const onUpdate = vi.fn();

    await renderAppearanceSection({
      language: 'zh',
      settings: {
        liveArtifactsCustomFontSize: 19,
      },
      onUpdate,
    });

    const slider = renderer.container.querySelector<HTMLInputElement>('#live-artifacts-custom-font-size');
    expect(slider).not.toBeNull();
    expect(slider?.value).toBe('19');
    expect(renderer.container.querySelector('#live-artifacts-font-size-mode')).toBeNull();

    act(() => {
      fireEvent.change(slider!, { target: { value: '22' } });
    });

    expect(onUpdate).toHaveBeenCalledWith('liveArtifactsCustomFontSize', 22);
  });

  it('updates the translate button visibility preference from the input toolbar group', async () => {
    const onUpdate = vi.fn();

    await renderAppearanceSection({
      language: 'zh',
      settings: {
        showInputTranslationButton: false,
      },
      onUpdate,
    });

    const toolbarHeading = Array.from(renderer.container.querySelectorAll('label')).find(
      (element) => element.textContent?.trim() === '输入框工具栏',
    );
    const toggle = within(renderer.container).getByRole('switch', { name: '显示翻译按钮' });

    expect(toolbarHeading).not.toBeUndefined();
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    act(() => {
      toggle.click();
    });

    expect(onUpdate).toHaveBeenCalledWith('showInputTranslationButton', true);
  });

  it('updates the paste button visibility preference', async () => {
    const onUpdate = vi.fn();

    await renderAppearanceSection({
      language: 'zh',
      settings: {
        showInputPasteButton: false,
      },
      onUpdate,
    });

    const toggle = within(renderer.container).getByRole('switch', { name: '显示粘贴按钮' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    act(() => {
      toggle.click();
    });

    expect(onUpdate).toHaveBeenCalledWith('showInputPasteButton', true);
  });

  it('updates the clear input button visibility preference', async () => {
    const onUpdate = vi.fn();

    await renderAppearanceSection({
      language: 'zh',
      settings: {
        showInputClearButton: false,
      },
      onUpdate,
    });

    const toggle = within(renderer.container).getByRole('switch', { name: '显示清空输入框按钮' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    act(() => {
      toggle.click();
    });

    expect(onUpdate).toHaveBeenCalledWith('showInputClearButton', true);
  });

  it('uses input toolbar defaults when visibility preferences are missing', async () => {
    await renderAppearanceSection({
      language: 'zh',
      settings: {
        showInputTranslationButton: undefined,
        showInputPasteButton: undefined,
        showInputClearButton: undefined,
      },
    });

    const findToggle = (name: string) => within(renderer.container).getByRole('switch', { name });

    expect(findToggle('显示翻译按钮')).toHaveAttribute('aria-checked', 'false');
    expect(findToggle('显示粘贴按钮')).toHaveAttribute('aria-checked', 'true');
    expect(findToggle('显示清空输入框按钮')).toHaveAttribute('aria-checked', 'true');
  });

  it('updates the selected-text formatting copy preference', async () => {
    const onUpdate = vi.fn();

    await renderAppearanceSection({
      language: 'zh',
      settings: {
        isCopySelectionFormattingEnabled: false,
      },
      onUpdate,
    });

    const toggle = within(renderer.container).getByRole('switch', { name: '复制选区时保留格式' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    act(() => {
      toggle.click();
    });

    expect(onUpdate).toHaveBeenCalledWith('isCopySelectionFormattingEnabled', true);
  });

  it('updates the reading font family from AppearanceSection', async () => {
    const onUpdate = vi.fn();

    await renderAppearanceSection({
      language: 'en',
      settings: {
        readingFontFamily: 'sans',
      },
      onUpdate,
    });

    const serifButton = renderer.container.querySelector<HTMLButtonElement>(
      '[data-settings-item="interface-reading-font"] button[aria-label="Serif"]',
    );
    expect(serifButton).not.toBeNull();

    act(() => {
      fireEvent.click(serifButton!);
    });

    expect(onUpdate).toHaveBeenCalledWith('readingFontFamily', 'serif');
  });
});
