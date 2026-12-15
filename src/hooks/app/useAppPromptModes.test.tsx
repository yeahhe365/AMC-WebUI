import { act, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatSettings } from '@/types';
import { createChatSettings } from '@/test/data/factories';
import { renderHook } from '@/test/render/renderer';
import { useMediaNavStore } from '@/stores/mediaNavStore';
import { useAppPromptModes } from './useAppPromptModes';

const { mockFocusChatInput } = vi.hoisted(() => ({ mockFocusChatInput: vi.fn() }));
vi.mock('@/utils/chat-input/focus', () => ({ focusChatInput: mockFocusChatInput }));

const renderPromptModes = (settings: Partial<ChatSettings> = {}) => {
  const setAppSettings = vi.fn();
  const setCommandedInput = vi.fn();
  const handleSendMessage = vi.fn();
  const hook = renderHook(() => {
    const [currentChatSettings, setCurrentChatSettings] = useState(() => createChatSettings(settings));
    return {
      ...useAppPromptModes({
        currentChatSettings,
        setCurrentChatSettings,
        setAppSettings,
        setCommandedInput,
        handleSendMessage,
      }),
      currentChatSettings,
    };
  });

  return { ...hook, setAppSettings, setCommandedInput, handleSendMessage };
};

describe('useAppPromptModes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('starts with OpenUI off even for a chat with legacy HTML settings', () => {
    const { result, unmount } = renderPromptModes({
      systemInstruction: '[LiveUI Inline Protocol]\nOld HTML prompt.',
    });

    expect(result.current.isLiveArtifactsPromptActive).toBe(false);
    expect(result.current.isOpenUiFormattingActive).toBe(false);
    unmount();
  });

  it('toggles OpenUI without changing app settings, the persona, or media navigation', () => {
    const settings = { systemInstruction: 'Answer in Chinese.', isPdfNavEnabled: true };
    const { result, setAppSettings, unmount } = renderPromptModes(settings);

    act(() => result.current.handleLoadLiveArtifactsPromptAndSave());
    expect(result.current.isLiveArtifactsPromptActive).toBe(true);
    expect(result.current.currentChatSettings).toMatchObject({ ...settings, isOpenUiEnabled: true });
    expect(mockFocusChatInput).toHaveBeenCalled();

    act(() => result.current.handleLoadLiveArtifactsPromptAndSave());
    expect(result.current.isLiveArtifactsPromptActive).toBe(false);
    expect(result.current.currentChatSettings).toMatchObject({ ...settings, isOpenUiEnabled: false });
    expect(setAppSettings).not.toHaveBeenCalled();
    unmount();
  });

  it('links the wand to OpenUI text layout', async () => {
    const { result, setCommandedInput, handleSendMessage, unmount } = renderPromptModes();

    await act(async () => result.current.handleSuggestionClick('organize', 'Visualize this'));
    expect(result.current.isOpenUiFormattingActive).toBe(true);
    expect(result.current.isLiveArtifactsPromptActive).toBe(true);
    expect(mockFocusChatInput).toHaveBeenCalledWith(50, { caret: 'end' });
    expect(handleSendMessage).not.toHaveBeenCalled();
    expect(setCommandedInput).not.toHaveBeenCalled();

    act(() => result.current.handleLoadLiveArtifactsPromptAndSave());
    expect(result.current.isLiveArtifactsPromptActive).toBe(false);
    expect(result.current.isOpenUiFormattingActive).toBe(false);

    act(() => result.current.handleLoadLiveArtifactsPromptAndSave());
    expect(result.current.isLiveArtifactsPromptActive).toBe(true);
    expect(result.current.isOpenUiFormattingActive).toBe(false);

    act(() => result.current.handleToggleOpenUiFormatting());
    expect(result.current.isLiveArtifactsPromptActive).toBe(true);
    expect(result.current.isOpenUiFormattingActive).toBe(true);
    act(() => result.current.handleToggleOpenUiFormatting());
    expect(result.current.isOpenUiFormattingActive).toBe(false);
    unmount();
  });

  it('suspends visual layout while a speech model is selected', () => {
    const { result, unmount } = renderPromptModes({
      modelId: 'gemini-3.8-flash-tts',
      isOpenUiEnabled: true,
      isOpenUiFormattingEnabled: true,
    });

    expect(result.current.isLiveArtifactsPromptActive).toBe(false);
    expect(result.current.isOpenUiFormattingActive).toBe(false);
    expect(result.current.currentChatSettings.isOpenUiFormattingEnabled).toBe(true);
    unmount();
  });

  it('closes media navigation when activating visual layout', () => {
    const { result, unmount } = renderPromptModes({ isPdfNavEnabled: true, taskSuggestionMode: 'translate' });
    useMediaNavStore.getState().openAs('pdf');

    act(() => result.current.handleToggleOpenUiFormatting());

    expect(result.current.currentChatSettings).toMatchObject({
      isOpenUiFormattingEnabled: true,
      isPdfNavEnabled: false,
      taskSuggestionMode: null,
    });
    expect(useMediaNavStore.getState().isOpen).toBe(false);
    unmount();
  });

  it('uses the explicitly selected vision mode when leaving OpenUI', async () => {
    const { result, unmount } = renderPromptModes({ isOpenUiEnabled: true });

    await act(async () => result.current.handleToggleBBoxMode());
    expect(result.current.isLiveArtifactsPromptActive).toBe(false);
    expect(result.current.currentChatSettings.visionPromptMode).toBe('bbox');

    await act(async () => result.current.handleToggleBBoxMode());
    expect(result.current.currentChatSettings.visionPromptMode).toBeNull();
    unmount();
  });

  it('sends a follow-up suggestion or fills the input according to its action', async () => {
    const { result, setCommandedInput, handleSendMessage, unmount } = renderPromptModes();

    await act(async () => result.current.handleSuggestionClick('follow-up', 'Show an example.'));
    expect(handleSendMessage).toHaveBeenCalledWith({ text: 'Show an example.', files: [] });
    expect(setCommandedInput).not.toHaveBeenCalled();

    await act(async () => result.current.handleSuggestionClick('follow-up-fill', 'Compare both options.'));
    expect(setCommandedInput).toHaveBeenCalledWith({
      text: 'Compare both options.\n',
      id: expect.any(Number),
      mode: 'append',
    });
    expect(mockFocusChatInput).toHaveBeenCalledWith(50, { caret: 'end' });
    unmount();
  });
});
