import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act } from 'react';
import type { LiveConnectParameters } from '@google/genai';
import { renderHook } from '@/test/render/renderer';
import { useLiveTranscription } from './useLiveTranscription';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { createLiveServerMessage } from '@/test/live-api/fixtures';

const mockLiveConnect = vi.fn();
vi.mock('@/services/api/liveApiAuth', () => ({
  getLiveApiClient: vi.fn(() =>
    Promise.resolve({
      live: {
        connect: mockLiveConnect,
      },
    }),
  ),
}));

describe('useLiveTranscription', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes with default idle state', () => {
    const { result, unmount } = renderHook(() =>
      useLiveTranscription({
        appSettings: DEFAULT_APP_SETTINGS,
        apiKey: 'test-api-key',
      }),
    );

    expect(result.current.isListening).toBe(false);
    expect(result.current.interimText).toBe('');
    expect(result.current.finalText).toBe('');
    expect(result.current.volume).toBe(0);
    expect(result.current.error).toBeNull();
    unmount();
  });

  it.each([
    { mode: 'SMART', modelId: undefined, expected: 'Hello again.' },
    { mode: 'VERBATIM', modelId: undefined, expected: 'Hello world. Hello again.' },
    { mode: 'SMART', modelId: 'gemini-3.5-transcribe-live', expected: 'Hello world. Hello again.' },
  ] as const)('finalizes $mode transcription using $modelId', async ({ mode, modelId, expected }) => {
    let callbacks!: LiveConnectParameters['callbacks'];
    const sendRealtimeInput = vi.fn();
    const close = vi.fn();
    mockLiveConnect.mockImplementation((params: LiveConnectParameters) => {
      callbacks = params.callbacks;
      return Promise.resolve({ sendRealtimeInput, close });
    });

    const mockGetUserMedia = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: vi.fn() }],
    });
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: mockGetUserMedia,
      },
    });

    class MockAudioContext {
      state = 'running';
      resume = vi.fn().mockResolvedValue(undefined);
      createMediaStreamSource = vi.fn().mockReturnValue({ connect: vi.fn(), disconnect: vi.fn() });
      audioWorklet = { addModule: vi.fn().mockResolvedValue(undefined) };
      destination = {};
      close = vi.fn().mockResolvedValue(undefined);
    }
    vi.stubGlobal('AudioContext', MockAudioContext);

    class MockAudioWorkletNode {
      port = { onmessage: null, close: vi.fn() };
      connect = vi.fn();
      disconnect = vi.fn();
    }
    vi.stubGlobal('AudioWorkletNode', MockAudioWorkletNode);

    const onInterim = vi.fn();
    const onFinal = vi.fn();

    const { result, unmount } = renderHook(() =>
      useLiveTranscription({
        appSettings: DEFAULT_APP_SETTINGS,
        apiKey: 'test-api-key',
        options: {
          mode,
          modelId,
          customVocabulary: ['AMC', 'Gemini'],
          onInterimTranscript: onInterim,
          onFinalTranscript: onFinal,
        },
      }),
    );

    await act(async () => {
      await result.current.startListening();
    });

    expect(mockLiveConnect).toHaveBeenCalledWith(
      expect.objectContaining({
        model: modelId ?? 'gemini-transcribe-live-1',
        config: expect.objectContaining({
          responseModalities: ['TEXT'],
          inputAudioTranscription: {
            mode,
            languageCodes: [],
            customVocabulary: ['AMC', 'Gemini'],
          },
        }),
      }),
    );

    expect(result.current.isListening).toBe(true);

    // Simulate interim text
    act(() => {
      callbacks.onmessage(
        createLiveServerMessage({
          serverContent: {
            interimInputTranscription: { text: 'Hello wor' },
          },
        }),
      );
    });
    expect(result.current.interimText).toBe('Hello wor');
    expect(onInterim).toHaveBeenCalledWith('Hello wor');

    // Simulate final committed text
    act(() => {
      callbacks.onmessage(
        createLiveServerMessage({
          serverContent: {
            inputTranscription: { text: 'Hello world.' },
          },
        }),
      );
    });
    expect(result.current.interimText).toBe('');
    expect(result.current.finalText).toBe('Hello world.');
    expect(onFinal).toHaveBeenCalledWith('Hello world.');

    sendRealtimeInput.mockImplementation(({ audioStreamEnd }) => {
      if (audioStreamEnd) {
        expect(close).not.toHaveBeenCalled();
        callbacks.onmessage(
          createLiveServerMessage({ serverContent: { inputTranscription: { text: 'Hello again.' } } }),
        );
      }
    });
    await act(async () => {
      expect(await result.current.stopListening()).toBe(expected);
    });
    expect(sendRealtimeInput).toHaveBeenCalledWith({ audioStreamEnd: true });
    expect(close).toHaveBeenCalledOnce();

    unmount();
    vi.unstubAllGlobals();
  });
});
