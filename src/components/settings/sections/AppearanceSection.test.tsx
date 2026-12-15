import { act } from 'react';
import type { SupportedLanguage } from '@/i18n/languageRegistry';
import { fireEvent, within } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '@/stores/settingsStore';
import { setupStoreStateReset } from '@/test/stores/reset';
import type { AppSettings } from '@/types';
import { AppearanceSection } from './AppearanceSection';
import { InterfaceToggles } from './appearance/InterfaceToggles';

vi.mock('@/components/shared/Tooltip', () => ({
  InfoTooltip: ({ text }: { text: string }) => <span className="sr-only">{text}</span>,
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
    section = 'appearance',
    onUpdate = vi.fn(),
  }: {
    language: SupportedLanguage;
    section?: 'chat' | 'appearance';
    settings?: Partial<AppSettings>;
    onUpdate?: (key: keyof AppSettings, value: AppSettings[keyof AppSettings]) => void;
  }) => {
    await act(async () => {
      useSettingsStore.setState({ language });
      const props = { settings: { ...settingsFixture, ...settings }, onUpdate };
      renderer.root.render(
        section === 'chat' ? <InterfaceToggles {...props} section="chat" /> : <AppearanceSection {...props} />,
      );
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
    expect(renderer.container.textContent).toContain('Rendering & Preview');
    expect(renderer.container.textContent).toContain('Notifications & Feedback');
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
    expect(renderer.container.textContent).toContain('渲染与预览');
    expect(renderer.container.textContent).toContain('通知与反馈');
    expect(renderer.container.textContent).not.toContain('交互与显示');
    expect(renderer.container.textContent).not.toContain('文件传输方式');
    expect(renderer.container.textContent).not.toContain('输入框工具栏');
    expect(renderer.container.querySelectorAll('details')).toHaveLength(3);
    expect(renderer.container.querySelector('details[open]')).toBeNull();
  });

  it('summarizes enabled chat controls and keeps them separate from appearance', async () => {
    await renderAppearanceSection({ language: 'en', section: 'chat' });
    expect(renderer.container.querySelectorAll('details')).toHaveLength(3);
    expect(renderer.container.textContent).not.toContain('Rendering & Preview');
    expect(renderer.container.querySelector('summary')).toHaveTextContent('Paste, Clear');
    expect(renderer.container.textContent).toContain('Streaming Responses');
    act(() => useSettingsStore.setState({ language: 'zh' }));
    expect(renderer.container.querySelector('summary')).toHaveTextContent('粘贴、清空');
    expect(renderer.container.textContent).toContain('对话行为');
    expect(renderer.container.textContent).toContain('剪贴板与粘贴');
    expect(renderer.container.textContent).toContain('复制选区时保留格式');
  });

  it('follows the reading size by default and allows independent sizing', async () => {
    const onUpdate = vi.fn();
    await renderAppearanceSection({ language: 'zh', onUpdate, settings: { baseFontSize: 18 } });
    fireEvent.click(within(renderer.container).getByText('OpenUI 基础字号'));
    const follow = within(renderer.container).getByRole('switch', { name: '跟随阅读字号' });
    expect(follow).toHaveAttribute('aria-checked', 'true');
    expect(renderer.container.querySelector('#live-artifacts-custom-font-size')).toBeNull();
    fireEvent.click(follow);
    expect(onUpdate).toHaveBeenCalledWith('liveArtifactsFollowReadingSize', false);
    await renderAppearanceSection({ language: 'zh', onUpdate, settings: { liveArtifactsFollowReadingSize: false } });
    expect(renderer.container.querySelector('#live-artifacts-custom-font-size')).toHaveValue('16');
  });

  it('does not render the legacy tap-to-send reply toggle', async () => {
    await renderAppearanceSection({
      language: 'zh',
      section: 'chat',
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

    fireEvent.click(within(renderer.container).getByText('OpenUI 基础字号'));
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
      section: 'chat',
      settings: {
        showInputTranslationButton: false,
      },
      onUpdate,
    });
    fireEvent.click(within(renderer.container).getByText('输入框工具栏'));

    const toggle = within(renderer.container).getByRole('switch', { name: '显示翻译按钮' });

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
      section: 'chat',
      settings: {
        showInputPasteButton: false,
      },
      onUpdate,
    });
    fireEvent.click(within(renderer.container).getByText('输入框工具栏'));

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
      section: 'chat',
      settings: {
        showInputClearButton: false,
      },
      onUpdate,
    });
    fireEvent.click(within(renderer.container).getByText('输入框工具栏'));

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
      section: 'chat',
      settings: {
        showInputTranslationButton: undefined,
        showInputPasteButton: undefined,
        showInputClearButton: undefined,
      },
    });
    fireEvent.click(within(renderer.container).getByText('输入框工具栏'));

    const findToggle = (name: string) => within(renderer.container).getByRole('switch', { name });

    expect(findToggle('显示翻译按钮')).toHaveAttribute('aria-checked', 'false');
    expect(findToggle('显示粘贴按钮')).toHaveAttribute('aria-checked', 'true');
    expect(findToggle('显示清空输入框按钮')).toHaveAttribute('aria-checked', 'true');
  });

  it('updates the selected-text formatting copy preference', async () => {
    const onUpdate = vi.fn();

    await renderAppearanceSection({
      language: 'zh',
      section: 'chat',
      settings: {
        isCopySelectionFormattingEnabled: false,
      },
      onUpdate,
    });
    fireEvent.click(within(renderer.container).getByText('剪贴板与粘贴'));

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

    const serifButton = within(renderer.container).getByRole('radio', { name: 'Serif' });

    act(() => {
      fireEvent.click(serifButton);
    });

    expect(onUpdate).toHaveBeenCalledWith('readingFontFamily', 'serif');
  });
});
