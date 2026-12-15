import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GlobalCommandPalette } from './GlobalCommandPalette';
import { useUIStore } from '@/stores/uiStore';
import { useChatStore } from '@/stores/chatStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useHistoryPrivacyStore } from '@/stores/historyPrivacyStore';
import { createChatSettings } from '@/test/data/factories';
import { GEMINI_PROVIDER_ID, type ModelOption } from '@/types';

describe('GlobalCommandPalette', () => {
  const onSelectSession = vi.fn();
  const onSelectModel = vi.fn();
  const renderPalette = (
    availableModels: ModelOption[] = [
      { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen' },
      { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', providerId: 'openai', connectionName: 'Work' },
    ],
    modelSwitchDisabled = false,
  ) =>
    render(
      <GlobalCommandPalette
        onSelectSession={onSelectSession}
        onSelectModel={onSelectModel}
        availableModels={availableModels}
        currentChatSettings={createChatSettings({ modelId: 'gemini-4-hydrogen', providerId: GEMINI_PROVIDER_ID })}
        modelSwitchDisabled={modelSwitchDisabled}
      />,
    );

  beforeEach(() => {
    onSelectSession.mockClear();
    useSettingsStore.setState({ language: 'en' });
    onSelectModel.mockClear();
    useHistoryPrivacyStore.setState({ isEnabled: false });
    useUIStore.setState({
      isCommandPaletteOpen: true,
      isSettingsModalOpen: false,
    });
    useChatStore.setState({
      savedSessions: [
        {
          id: 'session-1',
          title: 'Vue Migration Plan',
          timestamp: Date.now(),
          messages: [],
          settings: { modelId: 'claude-sonnet-5' } as never,
          isPinned: false,
          groupId: null,
        },
        {
          id: 'session-2',
          title: 'React 19 Hooks',
          timestamp: Date.now(),
          messages: [],
          settings: { modelId: 'gpt-6-sol' } as never,
          isPinned: true,
          groupId: null,
        },
      ],
      activeSessionId: 'session-1',
    });
  });

  it('renders command palette with search input and groups in English when language is en', () => {
    renderPalette();

    expect(screen.getByPlaceholderText(/Search sessions/i)).toBeInTheDocument();
    expect(screen.getByText('Common Actions')).toBeInTheDocument();
    expect(screen.getByText('New Chat')).toBeInTheDocument();
    expect(screen.getByText('Vue Migration Plan')).toBeInTheDocument();
    expect(screen.getByText('React 19 Hooks')).toBeInTheDocument();
    expect(screen.getByText('Switch AI Model')).toBeInTheDocument();
    expect(screen.getByText('Gemini 4 Hydrogen')).toBeInTheDocument();
    expect(screen.getByText('GPT-6.2 Sol')).toBeInTheDocument();
  });

  it('renders command palette in Chinese when language is zh', () => {
    useSettingsStore.setState({ language: 'zh' });
    renderPalette();

    expect(screen.getByPlaceholderText(/搜索会话/)).toBeInTheDocument();
    expect(screen.getByText('常用操作')).toBeInTheDocument();
    expect(screen.getByText('新建聊天')).toBeInTheDocument();
    expect(screen.getByText('切换 AI 模型')).toBeInTheDocument();
    expect(screen.getByText('打开设置面板')).toBeInTheDocument();
  });

  it('matches a model ID beyond the first eight rows and routes the exact connection', async () => {
    renderPalette([
      ...Array.from({ length: 12 }, (_, i) => ({ id: `a-${i}`, name: `Basic ${i}` })),
      { id: 'shared-id', name: 'Unlisted model', providerId: 'work', connectionName: 'Work' },
      { id: 'shared-id', name: 'Unlisted model', providerId: 'home', connectionName: 'Home' },
    ]);
    expect(screen.queryByText('Unlisted model')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'shared-id' } });
    fireEvent.click(await screen.findByText(/Work · shared-id/));
    expect(onSelectModel).toHaveBeenCalledExactlyOnceWith('shared-id', 'work');
  });

  it('distinguishes the native route and excludes unavailable connections', () => {
    renderPalette([
      { id: 'gemini-4-hydrogen', name: 'Native' },
      { id: 'gemini-4-hydrogen', name: 'Mirror', providerId: 'secondary' },
      { id: 'gemini-4', name: 'Shorter' },
      { id: 'offline', name: 'Unavailable', unavailable: true },
    ]);
    expect(screen.queryByText('Unavailable')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[cmdk-item][aria-current=true]')).toHaveLength(1);
    expect(screen.getByText('Native').closest('[cmdk-item]')).toHaveAttribute('aria-current', 'true');
    fireEvent.click(screen.getByText('Native'));
    expect(onSelectModel).toHaveBeenCalledExactlyOnceWith('gemini-4-hydrogen', GEMINI_PROVIDER_ID);
  });

  it('masks other session titles in privacy mode, including command values', () => {
    useHistoryPrivacyStore.setState({ isEnabled: true });
    renderPalette();
    expect(screen.getByText('Vue Migration Plan')).toBeInTheDocument();
    expect(screen.getByText('Hidden chat')).toBeInTheDocument();
    expect(screen.getByRole('dialog').innerHTML).not.toContain('React 19 Hooks');
  });

  it('blocks model changes during generation', () => {
    renderPalette(undefined, true);
    fireEvent.click(screen.getByText('GPT-6.2 Sol'));
    expect(onSelectModel).not.toHaveBeenCalled();
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(true);
  });

  it('allows clicking a session item to switch session and close palette', () => {
    renderPalette();

    const sessionItem = screen.getByText('React 19 Hooks');
    fireEvent.click(sessionItem);

    expect(onSelectSession).toHaveBeenCalledExactlyOnceWith('session-2');
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(false);
  });

  it('allows switching model by selecting a model item', () => {
    renderPalette();

    const gptItem = screen.getByText('GPT-6.2 Sol');
    fireEvent.click(gptItem);

    expect(onSelectModel).toHaveBeenCalledExactlyOnceWith('gpt-6.2-sol', 'openai');
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(false);
  });

  it('opens settings when clicking open settings command', () => {
    renderPalette();

    const settingsItem = screen.getByText('Open Settings Panel');
    fireEvent.click(settingsItem);

    expect(useUIStore.getState().isSettingsModalOpen).toBe(true);
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(false);
  });
});
