import { describe, expect, it } from 'vitest';
import { DEFAULT_MODEL_ID } from '@/constants/modelConfiguration';
import { getDefaultModelOptions } from './defaultModelOptions';

describe('getDefaultModelOptions', () => {
  it('omits the models removed from the default picker', () => {
    const ids = getDefaultModelOptions().map((model) => model.id);
    expect(ids).toHaveLength(23);
    for (const id of [
      'gemini-4-hydrogen',
      'gemini-3.5-live-translate-preview',
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash',
      'gemini-3.8-live',
      'gemini-3.8-live-extended-thinking',
      'gemini-3-pro-image',
      'gemini-4-argon',
    ]) {
      expect(ids).not.toContain(id);
    }
  });

  it('offers only Lyria 4 for music generation by default', () => {
    const ids = getDefaultModelOptions()
      .map((model) => model.id)
      .filter((id) => id.startsWith('lyria-'));
    expect(ids).toEqual(['lyria-4']);
  });

  it('offers the Gemini decision, research and robotics streaming models by default', () => {
    expect(getDefaultModelOptions().map((model) => model.id)).toEqual(
      expect.arrayContaining([
        'gemini-decision-1',
        'gemini-decision-2',
        'deep-research-preview-04-2026',
        'deep-research-max-preview-04-2026',
        'gemini-robotics-er-2-streaming-preview',
      ]),
    );
  });

  it('includes Gemini 4 Helium and Gemini Live 1 in the default list', () => {
    const models = getDefaultModelOptions();

    expect(models.find((model) => model.id === 'gemini-helium')).toMatchObject({ isPinned: true });
    expect(models.some((model) => model.id === 'gemini-live-1')).toBe(true);
  });

  it('includes Gemini Robotics-ER 2 in pinned defaults', () => {
    const models = getDefaultModelOptions();

    expect(models.some((model) => model.id === 'gemini-robotics-er-2-preview')).toBe(true);
  });

  it('keeps only the supported TTS defaults pinned', () => {
    const models = getDefaultModelOptions();
    const ttsIds = models
      .filter((model) => model.id.includes('-tts'))
      .map((model) => model.id)
      .sort();

    expect(ttsIds).toEqual(['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']);
  });

  it('offers Nano Banana 2.1 in the image group', () => {
    const models = getDefaultModelOptions();
    const nano = models.find((model) => model.id === 'gemini-nano-banana-2.1');

    expect(nano).toBeDefined();
    expect(nano?.name).toBe('Nano Banana 2.1');
  });

  it('leads the image section with Nano Banana 3 and keeps the available alternatives', () => {
    const models = getDefaultModelOptions();
    const imageIds = models
      .filter((model) => model.id.includes('image') || model.id.includes('nano-banana'))
      .map((model) => model.id);

    expect(imageIds).toEqual(['gemini-nano-banana-3', 'gemini-nano-banana-2.1', 'gemini-3.1-flash-lite-image']);
  });

  it('uses Google’s “Nano Banana 2 Lite” name for the lite image model', () => {
    const models = getDefaultModelOptions();
    const lite = models.find((model) => model.id === 'gemini-3.1-flash-lite-image');

    expect(lite?.name).toBe('Nano Banana 2 Lite');
  });

  it('does not offer the shut-down Gemini 2.0 models', () => {
    const models = getDefaultModelOptions();

    expect(models.some((model) => model.id === 'gemini-2.0-flash')).toBe(false);
  });

  it('does not include removed Imagen models', () => {
    const models = getDefaultModelOptions();

    expect(models.some((model) => model.id.includes('imagen'))).toBe(false);
  });

  it('does not include removed Gemini 2.5 Flash preview models', () => {
    const models = getDefaultModelOptions();

    expect(models.some((model) => model.id === 'gemini-2.5-flash-preview-09-2025')).toBe(false);
    expect(models.some((model) => model.id === 'gemini-2.5-flash-lite-preview-09-2025')).toBe(false);
    expect(models.some((model) => model.id === 'gemini-2.5-flash-native-audio-preview-12-2025')).toBe(false);
  });

  it('does not include removed Gemini 3 Flash', () => {
    const models = getDefaultModelOptions();

    expect(models.some((model) => model.id === 'gemini-3-flash-preview')).toBe(false);
    expect(models.some((model) => model.id === 'gemini-3-flash')).toBe(false);
  });

  it('does not include deprecated Gemini 3.1 Flash Lite or auto-routed 3.5 Flash', () => {
    const models = getDefaultModelOptions();

    // 3.1 Flash-Lite has a shutdown date (2027-05-07); 3.5 Flash no longer exists in
    // AI Studio and routes every API call to 3.6 Flash, so listing it would lie.
    expect(models.some((model) => model.id === 'gemini-3.1-flash-lite')).toBe(false);
    expect(models.some((model) => model.id === 'gemini-3.5-flash')).toBe(false);
  });

  it('keeps the default model id inside the default list', () => {
    const models = getDefaultModelOptions();

    // A default the picker cannot render would leave new sessions on a model that
    // only resolves through the id fallback.
    expect(models.some((model) => model.id === DEFAULT_MODEL_ID)).toBe(true);
  });

  it('keeps preview ids but omits Preview from default display names', () => {
    const models = getDefaultModelOptions();

    expect(models.some((model) => model.id.includes('preview'))).toBe(true);
    expect(models.every((model) => !/\bpreview\b/i.test(model.name))).toBe(true);
  });

  it('leads with Helium and keeps Hydrogen out of the default list', () => {
    const models = getDefaultModelOptions();
    const carbon = models.find((model) => model.id === 'gemini-4-carbon');
    const argon = models.find((model) => model.id === 'gemini-4-argon');

    expect(models.some((model) => model.id === 'gemini-4-hydrogen')).toBe(false);
    expect(carbon).toBeDefined();
    expect(argon).toBeUndefined();
    expect(models.some((model) => model.id === 'gemini-4-live')).toBe(true);
    expect(models.some((model) => model.id === 'gemini-4-live-translate')).toBe(true);
    expect(carbon?.isPinned).toBe(true);
    expect(models[0]).toMatchObject({ id: 'gemini-helium', isPinned: true });
    expect(models[1]?.id).toBe('gemini-4-carbon');
    expect(models[2]?.id).toBe('gemini-4-neon');
  });
});
