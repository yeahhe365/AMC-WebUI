import { describe, expect, it } from 'vitest';
import { LOCAL_PYTHON_SYSTEM_PROMPT } from '@/features/prompts/localPython';
import { MediaResolution, type LiveClientFunctions } from '@/types';
import { useLiveConfig, type LiveConfig } from './useLiveConfig';
import { createChatSettings } from '@/test/data/factories';
import { renderHook } from '@/test/render/renderer';

const createLiveClientFunctions = (overrides: LiveClientFunctions): LiveClientFunctions => overrides;

const baseChatSettings = createChatSettings({
  modelId: 'gemini-3.8-live',
  temperature: 1,
  topP: 0.95,
  topK: 64,
  showThoughts: true,
  systemInstruction: '',
  ttsVoice: 'Zephyr',
  thinkingBudget: -1,
  thinkingLevel: 'LOW' as const,
  lockedApiKey: null,
  isGoogleSearchEnabled: false,
  isCodeExecutionEnabled: false,
  isLocalPythonEnabled: false,
  isUrlContextEnabled: false,
  isDeepSearchEnabled: false,
  isRawModeEnabled: false,
  hideThinkingInContext: false,
  safetySettings: [],
  mediaResolution: MediaResolution.MEDIA_RESOLUTION_UNSPECIFIED,
});

describe('useLiveConfig', () => {
  it('enables proactive video and uses a selected voice for Gemini 4 Live', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: {
          ...baseChatSettings,
          modelId: 'gemini-4-live',
          livePresetVoice: 'Kore',
          liveProactiveVideo: true,
        },
        sessionHandle: null,
      }),
    );
    expect(result.current.liveConfig).toMatchObject({
      proactivity: { proactiveAudio: true, proactiveVideo: true },
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
    });
    unmount();
  });

  it('uses a fixed preset for Gemini 4 Live Translate', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: { ...baseChatSettings, modelId: 'gemini-4-live-translate', livePresetVoice: 'Kore' },
        sessionHandle: null,
      }),
    );
    expect(result.current.liveConfig).toMatchObject({
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
    });
    unmount();
  });

  it('enables session resumption from the first connection', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: baseChatSettings,
        sessionHandle: null,
      }),
    );

    expect((result.current.liveConfig as LiveConfig).sessionResumption).toEqual({});
    unmount();
  });

  it('omits thinkingConfig for Gemini 3.8 Live sessions per official specification', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: baseChatSettings,
        sessionHandle: null,
      }),
    );

    expect((result.current.liveConfig as LiveConfig).thinkingConfig).toBeUndefined();
    unmount();
  });

  it('configures thinkingConfig and NON_BLOCKING tools for Gemini 3.8 Live Extended Thinking', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: createChatSettings({
          ...baseChatSettings,
          modelId: 'gemini-3.8-live-extended-thinking',
          thinkingLevel: 'HIGH',
        }),
        sessionHandle: null,
        clientFunctions: createLiveClientFunctions({
          turn_on_the_lights: {
            declaration: {
              name: 'turn_on_the_lights',
              description: 'Turns on the lights.',
            },
            handler: async () => ({ response: 'ok' }),
          },
        }),
      }),
    );

    expect((result.current.liveConfig as LiveConfig).thinkingConfig).toEqual({
      thinkingLevel: 'HIGH',
      includeThoughts: true,
    });
    expect((result.current.liveConfig as LiveConfig).tools).toEqual([
      {
        functionDeclarations: [
          {
            name: 'turn_on_the_lights',
            description: 'Turns on the lights.',
            behavior: 'NON_BLOCKING',
          },
        ],
      },
    ]);
    unmount();
  });

  it.each([
    ['MINIMAL', undefined, undefined],
    ['HIGH', { thinkingLevel: 'HIGH', includeThoughts: true }, 'NON_BLOCKING'],
  ] as const)(
    'configures Gemini 4 Live in %s mode without a thinking budget',
    (thinkingLevel, thinkingConfig, behavior) => {
      const { result, unmount } = renderHook(() =>
        useLiveConfig({
          chatSettings: { ...baseChatSettings, modelId: 'gemini-4-live', thinkingLevel, thinkingBudget: 2048 },
          sessionHandle: null,
          clientFunctions: {
            lookup: { declaration: { name: 'lookup' }, handler: async () => ({ response: 'ok' }) },
          },
        }),
      );

      expect((result.current.liveConfig as LiveConfig).thinkingConfig).toEqual(thinkingConfig);
      expect(result.current.tools[0]?.functionDeclarations?.[0]?.behavior).toBe(behavior);
      unmount();
    },
  );

  it('configures Gemini Live 1 with the modern Live thinking and tool behavior', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: { ...baseChatSettings, modelId: 'gemini-live-1', thinkingLevel: 'HIGH' },
        sessionHandle: null,
        clientFunctions: {
          lookup: { declaration: { name: 'lookup' }, handler: async () => ({ response: 'ok' }) },
        },
      }),
    );

    expect((result.current.liveConfig as LiveConfig).thinkingConfig).toEqual({
      thinkingLevel: 'HIGH',
      includeThoughts: true,
    });
    expect(result.current.tools[0]?.functionDeclarations?.[0]?.behavior).toBe('NON_BLOCKING');
    unmount();
  });

  it('configures thinkingBudget for Gemini 2.5 native audio live models', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: createChatSettings({
          ...baseChatSettings,
          modelId: 'gemini-2.5-flash-native-audio-preview-12-2025',
          thinkingBudget: 2048,
        }),
        sessionHandle: null,
      }),
    );

    expect((result.current.liveConfig as LiveConfig).thinkingConfig).toEqual({
      includeThoughts: true,
      thinkingBudget: 2048,
    });
    unmount();
  });

  it('declares client-side function tools when provided', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: baseChatSettings,
        sessionHandle: null,
        clientFunctions: createLiveClientFunctions({
          turn_on_the_lights: {
            declaration: {
              name: 'turn_on_the_lights',
              description: 'Turns on the lights.',
            },
            handler: async () => ({ response: 'ok' }),
          },
        }),
      }),
    );

    expect((result.current.liveConfig as LiveConfig).tools).toContainEqual({
      functionDeclarations: [
        {
          name: 'turn_on_the_lights',
          description: 'Turns on the lights.',
        },
      ],
    });
    unmount();
  });

  it('appends the local python execution prompt when the live session exposes run_local_python', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: createChatSettings({
          ...baseChatSettings,
          systemInstruction: 'Custom live instruction',
        }),
        sessionHandle: null,
        clientFunctions: createLiveClientFunctions({
          run_local_python: {
            declaration: {
              name: 'run_local_python',
              description: 'Runs Python locally.',
            },
            handler: async () => ({ response: 'ok' }),
          },
        }),
      }),
    );

    expect(
      (result.current.liveConfig as { systemInstruction?: { parts: Array<{ text: string }> } }).systemInstruction,
    ).toEqual({
      parts: [
        {
          text: `Custom live instruction\n\n${LOCAL_PYTHON_SYSTEM_PROMPT}`,
        },
      ],
    });
    unmount();
  });

  it('strips legacy visual feature markers from systemInstruction in liveConfig', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: createChatSettings({
          ...baseChatSettings,
          systemInstruction: 'Voice persona\n\n[LiveUI Inline Protocol]\nVisual rules...',
        }),
        sessionHandle: null,
      }),
    );

    expect(
      (result.current.liveConfig as { systemInstruction?: { parts: Array<{ text: string }> } }).systemInstruction,
    ).toEqual({
      parts: [
        {
          text: 'Voice persona',
        },
      ],
    });
    unmount();
  });

  it.each(['gemini-3.5-live-translate-preview', 'gemini-4-live-translate'])(
    'emits a translation config for %s',
    (modelId) => {
      const { result, unmount } = renderHook(() =>
        useLiveConfig({
          chatSettings: createChatSettings({
            ...baseChatSettings,
            modelId,
          }),
          sessionHandle: null,
        }),
      );

      expect(result.current.liveConfig.responseModalities).toEqual(['AUDIO']);
      // 未传 liveTranslateConfig 时走默认 targetLanguageCode 'en'，echo 关闭
      expect(
        (
          result.current.liveConfig as {
            translationConfig: { targetLanguageCode: string; echoTargetLanguage: boolean };
          }
        ).translationConfig,
      ).toEqual({
        targetLanguageCode: 'en',
        echoTargetLanguage: false,
      });
      expect(result.current.liveConfig).not.toHaveProperty('speechConfig');
      expect(result.current.liveConfig).not.toHaveProperty('tools');
      expect(result.current.liveConfig).not.toHaveProperty('contextWindowCompression');
      expect(result.current.liveConfig).not.toHaveProperty('thinkingConfig');
      expect(result.current.liveConfig).not.toHaveProperty('systemInstruction');
      // tools 数组应为空（builder 不产生 tools）
      expect(result.current.tools).toEqual([]);
      unmount();
    },
  );

  it('uses the provided target language code and echo flag for live-translate models', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: createChatSettings({
          ...baseChatSettings,
          modelId: 'gemini-3.5-live-translate-preview',
        }),
        sessionHandle: null,
        liveTranslateConfig: { targetLanguageCode: 'ja', echoTargetLanguage: true },
      }),
    );

    expect(
      (result.current.liveConfig as { translationConfig: { targetLanguageCode: string; echoTargetLanguage: boolean } })
        .translationConfig,
    ).toEqual({
      targetLanguageCode: 'ja',
      echoTargetLanguage: true,
    });
    unmount();
  });

  it('configures push-to-talk and disable barge-in in realtimeInputConfig', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: baseChatSettings,
        sessionHandle: null,
        isPushToTalk: true,
        allowBargeIn: false,
      }),
    );

    expect((result.current.liveConfig as LiveConfig).realtimeInputConfig).toEqual({
      automaticActivityDetection: { disabled: true },
      activityHandling: 'NO_INTERRUPTION',
    });
    unmount();
  });

  it('builds text-only config with empty tools for live-transcribe models', () => {
    const { result, unmount } = renderHook(() =>
      useLiveConfig({
        chatSettings: createChatSettings({
          ...baseChatSettings,
          modelId: 'gemini-transcribe-live-1',
        }),
        sessionHandle: null,
      }),
    );

    expect(result.current.liveConfig).toEqual({
      responseModalities: ['TEXT'],
      inputAudioTranscription: {},
    });
    expect(result.current.tools).toEqual([]);
    unmount();
  });
});
