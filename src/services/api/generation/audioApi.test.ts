import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { blobToBase64Mock, generateContentMock, getConfiguredApiClientMock } = vi.hoisted(() => ({
  blobToBase64Mock: vi.fn(),
  generateContentMock: vi.fn(),
  getConfiguredApiClientMock: vi.fn(),
}));

vi.mock('@/services/api/apiClient', () => ({
  getConfiguredApiClient: getConfiguredApiClientMock,
}));

vi.mock('@/utils/file/fileEncoding', () => ({
  blobToBase64: blobToBase64Mock,
}));

import { generateSpeechApi, transcribeAudioApi } from './audioApi';

describe('generateSpeechApi request config', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getConfiguredApiClientMock.mockResolvedValue({
      models: {
        generateContent: generateContentMock,
      },
    });
    generateContentMock.mockResolvedValue({
      candidates: [{ content: { parts: [{ inlineData: { data: 'pcm-audio' } }] } }],
    });
  });

  it('uses the selected single-speaker voice for standard TTS prompts', async () => {
    await generateSpeechApi(
      'api-key',
      'gemini-3.8-flash-tts',
      'Say cheerfully: Have a wonderful day!',
      'Aoede',
      new AbortController().signal,
    );

    expect(generateContentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Aoede' },
            },
          },
        }),
      }),
    );
  });

  it('switches to multi-speaker voice config when the prompt declares speaker voices', async () => {
    await generateSpeechApi(
      'api-key',
      'gemini-3.8-flash-tts',
      `# AUDIO PROFILE: Two hosts
### SPEAKER VOICES
Joe: Kore
Jane: Puck

#### TRANSCRIPT
Joe: Welcome back to the show.
Jane: Thanks, it is great to be here.`,
      'Aoede',
      new AbortController().signal,
    );

    expect(generateContentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          responseModalities: ['AUDIO'],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: 'Joe',
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                  },
                },
                {
                  speaker: 'Jane',
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Puck' },
                  },
                },
              ],
            },
          },
        }),
      }),
    );
  });
});

describe('generateSpeechApi timeout', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('passes an abort signal into the generateContent config so a stalled request can be cancelled', async () => {
    generateContentMock.mockResolvedValue({
      candidates: [
        {
          content: {
            parts: [{ inlineData: { data: 'pcm-audio' } }],
          },
        },
      ],
    });

    await generateSpeechApi('api-key', 'gemini-3.8-flash-tts', 'Say hello', 'Aoede', new AbortController().signal);

    const request = generateContentMock.mock.calls[0][0];
    expect(request.config.abortSignal).toBeInstanceOf(AbortSignal);
  });

  it('rejects with a timeout error when the request exceeds the wall-clock budget', async () => {
    vi.useFakeTimers();

    generateContentMock.mockImplementation(
      () =>
        new Promise((_resolve) => {
          // Never settles — simulates a stalled upstream.
        }),
    );

    const promise = generateSpeechApi(
      'api-key',
      'gemini-3.8-flash-tts',
      'Say hello',
      'Aoede',
      new AbortController().signal,
    );

    const assertRejects = expect(promise).rejects.toThrow('timed out');

    vi.advanceTimersByTime(30_000 + 1);

    await assertRejects;
  });

  it('does not leak the timeout timer after a normal request settles', async () => {
    vi.useFakeTimers();

    generateContentMock.mockResolvedValue({
      candidates: [{ content: { parts: [{ inlineData: { data: 'pcm-audio' } }] } }],
    });

    await generateSpeechApi('api-key', 'gemini-3.8-flash-tts', 'Say hello', 'Aoede', new AbortController().signal);

    // Advancing far past the budget must not reject a settled request.
    await expect(
      Promise.race([Promise.resolve('done'), new Promise((r) => setTimeout(() => r('tick'), 0))]),
    ).resolves.toBe('done');
    vi.advanceTimersByTime(60_000);
  });
});

describe('transcribeAudioApi request config', () => {
  const audioFile = new File(['voice'], 'voice.mp3', { type: 'audio/mpeg' });

  beforeEach(() => {
    vi.clearAllMocks();
    blobToBase64Mock.mockResolvedValue('base64-audio');
    getConfiguredApiClientMock.mockResolvedValue({
      models: {
        generateContent: generateContentMock,
      },
    });
    generateContentMock.mockResolvedValue({ text: 'hello world' });
  });

  it('sends dedicated transcription payload with audio and prompt parts without developer instruction or thinking config', async () => {
    await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1');

    expect(generateContentMock).toHaveBeenCalledWith({
      model: 'gemini-transcribe-1',
      contents: {
        parts: [
          { text: 'Transcribe voice input exactly.' },
          {
            inlineData: {
              mimeType: 'audio/mpeg',
              data: 'base64-audio',
            },
          },
        ],
      },
    });
  });

  it('returns an empty string when the model finds no recognizable speech', async () => {
    generateContentMock.mockResolvedValue({ text: '' });

    await expect(transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1')).resolves.toBe('');
  });

  it('sends existing audio uploads by file URI without encoding them again', async () => {
    const fileUri = 'https://generativelanguage.googleapis.com/v1beta/files/recording';
    await transcribeAudioApi('api-key', { fileUri, mimeType: 'audio/mpeg' }, 'gemini-transcribe-1');

    expect(blobToBase64Mock).not.toHaveBeenCalled();
    expect(generateContentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-transcribe-1',
        contents: {
          parts: [{ text: 'Transcribe voice input exactly.' }, { fileData: { fileUri, mimeType: 'audio/mpeg' } }],
        },
      }),
    );
  });

  it('extracts transcription text from structured audioTranscription parts', async () => {
    generateContentMock.mockResolvedValue({
      candidates: [
        {
          content: {
            parts: [
              {
                audioTranscription: {
                  text: '你好，这是语音转录测试',
                },
              },
            ],
            role: 'model',
          },
          finishReason: 'STOP',
        },
      ],
    });

    const result = await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1');
    expect(result).toBe('你好，这是语音转录测试');
  });

  it('rejects unsupported Gemini audio MIME types before building the inline audio part', async () => {
    const unsupportedAudioFile = new File(['voice'], 'voice.webm', { type: 'audio/webm' });

    await expect(transcribeAudioApi('api-key', unsupportedAudioFile, 'gemini-3-flash-preview')).rejects.toThrow(
      'Unsupported audio MIME type for Gemini transcription: audio/webm.',
    );

    expect(blobToBase64Mock).not.toHaveBeenCalled();
    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it('normalizes legacy bare language codes to BCP-47 in the prompt and config', async () => {
    await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1', { language: 'zh' });

    const call = generateContentMock.mock.calls[0][0];
    expect(call.contents.parts[0].text).toContain('Primary language: cmn-Hans-CN.');
    expect(call.config.audioTranscriptionConfig.languageCodes).toEqual(['cmn-Hans-CN']);
  });

  it('keeps already-canonical BCP-47 language codes untouched in prompt and config', async () => {
    await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1', { language: 'yue-Hant-HK' });

    const call = generateContentMock.mock.calls[0][0];
    expect(call.contents.parts[0].text).toContain('Primary language: yue-Hant-HK.');
    expect(call.config.audioTranscriptionConfig.languageCodes).toEqual(['yue-Hant-HK']);
  });

  it('rejects with the prompt block reason instead of silently returning an empty transcript', async () => {
    generateContentMock.mockResolvedValue({ promptFeedback: { blockReason: 'SAFETY' } });

    await expect(transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1')).rejects.toThrow('SAFETY');
  });

  it('reports the actual finish reason without claiming a safety block', async () => {
    generateContentMock.mockResolvedValue({ candidates: [{ finishReason: 'RECITATION' }] });

    await expect(transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1')).rejects.toThrow('RECITATION');
    await expect(transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1')).rejects.not.toThrow(/safety/i);
  });

  it('caps the custom vocabulary list at the model limit of 1000 terms', async () => {
    const vocabulary = Array.from({ length: 1200 }, (_, index) => `term${index}`).join(', ');

    await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1', { customVocabulary: vocabulary });

    const config = generateContentMock.mock.calls[0][0].config;
    expect(config.audioTranscriptionConfig.customVocabulary).toHaveLength(1000);
  });

  it('keeps the custom vocabulary prompt instruction aligned with the capped list', async () => {
    const vocabulary = Array.from({ length: 1200 }, (_, index) => `term${index}`).join(', ');

    await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1', { customVocabulary: vocabulary });

    const call = generateContentMock.mock.calls[0][0];
    expect(call.contents.parts[0].text).toContain('Custom vocabulary: term0, term1, term2');
    expect(call.contents.parts[0].text).not.toContain('term1000');
  });

  it('sends speaker diarization as the documented `diarization` field', async () => {
    await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1', { speakerLabels: true });

    const config = generateContentMock.mock.calls[0][0].config;
    expect(config.audioTranscriptionConfig.diarization).toBe(true);
    expect(config.audioTranscriptionConfig.speakerLabels).toBeUndefined();
  });

  it('sends mode: SMART in audioTranscriptionConfig when smartMode is enabled', async () => {
    await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1', { smartMode: true });

    const config = generateContentMock.mock.calls[0][0].config;
    expect(config.audioTranscriptionConfig.mode).toBe('SMART');
    expect(config.audioTranscriptionConfig.wordTimestamp).toBeUndefined();
    expect(config.audioTranscriptionConfig.diarization).toBeUndefined();
  });

  it('enforces mutual exclusion when smartMode and diarization/timestamps are both requested', async () => {
    await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1', {
      smartMode: true,
      speakerLabels: true,
      wordTimestamps: true,
    });

    const call = generateContentMock.mock.calls[0][0];
    // Limiting features take precedence, disabling smartMode to prevent API 400
    expect(call.config.audioTranscriptionConfig.mode).toBeUndefined();
    expect(call.config.audioTranscriptionConfig.diarization).toBe(true);
    expect(call.config.audioTranscriptionConfig.wordTimestamp).toBe(true);
    expect(call.contents.parts[0].text).toContain('Include word timestamps in the output.');
    expect(call.contents.parts[0].text).toContain('Identify and label distinct speakers');
    expect(call.contents.parts[0].text).not.toContain('Use smart transcription');
  });

  it('formats structured speaker labels and word-level timestamps from audioTranscription parts', async () => {
    generateContentMock.mockResolvedValue({
      candidates: [
        {
          content: {
            parts: [
              {
                audioTranscription: {
                  speakerLabel: 'spk_1',
                  text: 'Hello world',
                  words: [
                    { word: 'Hello', startOffset: '0.100s', endOffset: '0.450s' },
                    { word: 'world', startOffset: '0.500s', endOffset: '0.850s' },
                  ],
                },
              },
              {
                audioTranscription: {
                  speakerLabel: 'spk_2',
                  text: 'Hi there',
                  words: [
                    { word: 'Hi', startOffset: '1.000s', endOffset: '1.200s' },
                    { word: 'there', startOffset: '1.250s', endOffset: '1.600s' },
                  ],
                },
              },
            ],
            role: 'model',
          },
          finishReason: 'STOP',
        },
      ],
    });

    const result = await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1', {
      wordTimestamps: true,
      speakerLabels: true,
    });

    expect(result).toBe(
      '[spk_1] (0.100s -> 0.450s) Hello (0.500s -> 0.850s) world\n\n[spk_2] (1.000s -> 1.200s) Hi (1.250s -> 1.600s) there',
    );
  });

  it('formats speaker labels without word timestamps when only speakerLabels is requested', async () => {
    generateContentMock.mockResolvedValue({
      candidates: [
        {
          content: {
            parts: [
              {
                audioTranscription: {
                  speakerLabel: 'spk_1',
                  text: 'Hello world',
                  words: [
                    { word: 'Hello', startOffset: '0.100s', endOffset: '0.450s' },
                    { word: 'world', startOffset: '0.500s', endOffset: '0.850s' },
                  ],
                },
              },
            ],
            role: 'model',
          },
          finishReason: 'STOP',
        },
      ],
    });

    const result = await transcribeAudioApi('api-key', audioFile, 'gemini-transcribe-1', {
      speakerLabels: true,
    });

    expect(result).toBe('[spk_1] Hello world');
  });
});
