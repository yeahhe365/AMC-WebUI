import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { DEFAULT_SAFETY_SETTINGS } from '@/constants/safetySettings';
import { getTranslator } from '@/i18n/coreTranslations';
import { ensureFeatureTranslations } from '@/i18n/featureTranslations';
import { GEMINI_PROVIDER_ID, HarmBlockThreshold, type AppSettings, type ModelOption } from '@/types';
import { getModifiedSettings } from './modifiedSettings';

const changes = (settings: Partial<AppSettings>, customModels: ModelOption[] | null = null) =>
  getModifiedSettings({ ...DEFAULT_APP_SETTINGS, ...settings }, customModels, customModels ?? [], getTranslator('en'));

describe('modified settings', () => {
  beforeAll(async () => {
    await ensureFeatureTranslations('settings');
  });

  it('compares effective values and excludes configuration and credentials', () => {
    expect(
      changes({
        providerId: undefined,
        selectionAskProviderId: GEMINI_PROVIDER_ID,
        showInputClearButton: undefined,
        readingFontFamily: undefined,
        presencePenalty: 0,
        frequencyPenalty: 0,
        stopSequences: [],
        customShortcuts: { 'input.sendMessage': 'enter' },
        safetySettings: [...DEFAULT_SAFETY_SETTINGS].reverse(),
        apiKey: 'key',
        apiProxyUrl: 'https://example.com/',
        useApiProxy: true,
        useCustomApiConfig: true,
        serverAccessPassword: 'password',
      }),
    ).toEqual([]);
    expect(changes({ seed: 0 })).toMatchObject([{ id: 'models-seed', reset: { seed: undefined } }]);
  });

  it('uses the current custom catalog to resolve both the default model and the Tab cycle', () => {
    const models = [
      { id: 'other', name: 'Other' },
      { id: 'preferred', name: 'Preferred', isPinned: true },
    ];
    expect(changes({ modelId: 'preferred', tabModelCycleIds: ['other', 'preferred'] }, models)).toEqual([]);
    expect(
      changes({ modelId: 'preferred', providerId: 'external', tabModelCycleIds: ['other'] }, models),
    ).toMatchObject([
      { id: 'models-primary', reset: { modelId: 'preferred', providerId: GEMINI_PROVIDER_ID } },
      { id: 'shortcuts-cycle-models', reset: { tabModelCycleIds: undefined } },
    ]);
    expect(changes({}, [])[0]?.reset).toEqual({ modelId: '', providerId: GEMINI_PROVIDER_ID });
  });

  it('only counts an independent OpenUI size and restores following the reading size', () => {
    expect(changes({ liveArtifactsCustomFontSize: 19, liveArtifactsFollowReadingSize: true })).toEqual([]);
    const [legacy] = changes({ liveArtifactsCustomFontSize: 19 });
    expect(legacy).toMatchObject({ id: 'interface-live-artifacts-font', currentValue: '19px' });
    const [fixed] = changes({ liveArtifactsCustomFontSize: 16, liveArtifactsFollowReadingSize: false });
    expect(fixed).toMatchObject({ currentValue: '16px', defaultValue: 'Follow reading size' });
    expect(changes({ liveArtifactsCustomFontSize: 19, ...fixed.reset })).toEqual([]);
  });

  it('resets only the changed category, file type, or shortcut and detects binding conflicts', () => {
    const [first, second] = DEFAULT_SAFETY_SETTINGS;
    const changed = { ...second, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH };
    const filesApiConfig = { ...DEFAULT_APP_SETTINGS.filesApiConfig, images: true, pdfs: false };
    const items = changes({
      filesApiConfig,
      safetySettings: [changed, { ...first, threshold: HarmBlockThreshold.BLOCK_NONE }],
      customShortcuts: { 'input.sendMessage': '', 'input.newLine': 'enter' },
      disabledShortcutIds: ['general.newChat', 'input.newLine'],
    });
    expect(items.find(({ id }) => id === `gemini-safety-${first.category}`)?.reset).toEqual({
      safetySettings: [changed, first],
    });
    expect(items.find(({ id }) => id === 'data-files-strategy-images')?.reset).toEqual({
      filesApiConfig: { ...filesApiConfig, images: false },
    });
    expect(items.find(({ id }) => id === 'shortcut-input.newLine')?.reset).toEqual({
      customShortcuts: { 'input.sendMessage': '' },
      disabledShortcutIds: ['general.newChat'],
    });
    const conflict = changes({ customShortcuts: { 'input.sendMessage': '', 'input.newLine': 'enter' } });
    expect(conflict.find(({ id }) => id === 'shortcut-input.sendMessage')?.conflict).toContain('Enter');
  });

  it('excludes OpenUI drafts that the request would ignore', () => {
    expect(changes({ liveArtifactsSystemPrompt: 'Old prompt' })).toEqual([]);
    expect(changes({ liveArtifactsSystemPrompts: { inline: 'An openui-language example' } })).toEqual([]);
  });

  it('clears both generations of prompt storage and preserves access to hidden subsettings', () => {
    const items = changes({
      liveArtifactsSystemPrompt: 'legacy openui-lang prompt',
      isAutoTitleEnabled: false,
      autoTitleIncludeEmoji: false,
    });
    expect(items.find(({ id }) => id === 'models-live-artifacts')?.reset).toEqual({
      liveArtifactsSystemPrompt: '',
      liveArtifactsSystemPrompts: { inline: '' },
    });
    expect(items.find(({ id }) => id === 'models-auto-title-emoji')).toMatchObject({
      targetId: 'models-auto-title',
      reset: { autoTitleIncludeEmoji: true },
    });
  });
});
