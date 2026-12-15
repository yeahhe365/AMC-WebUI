import { CATEGORY_TRANSLATION_KEYS, DEFAULT_SAFETY_SETTINGS } from '@/constants/safetySettings';
import { DEFAULT_APP_SETTINGS, getDefaultSettingsModelId } from '@/constants/settingsDefaults';
import {
  FILE_STRATEGY_TYPES,
  SETTINGS_SEARCH_CATALOG,
  type SettingsSearchEntry,
} from '@/constants/settingsSearchCatalog';
import { SHORTCUT_REGISTRY } from '@/constants/shortcuts';
import { TRANSLATION_TARGET_LANGUAGE_OPTIONS } from '@/constants/translationOptions';
import { LANGUAGE_META } from '@/i18n/languageRegistry';
import { interpolate } from '@/i18n/interpolate';
import { GEMINI_PROVIDER_ID, type AppSettings, type ModelOption } from '@/types';
import { resolveChatApiRoute } from './chat/chatApiRoute';
import { getLiveArtifactsSystemPromptOverride } from './live-ui/liveUiPromptSettings';
import { isOpenUiCustomPrompt } from './live-ui/openUiProtocol';
import { followsReadingSize, resolveLiveUiFontSize } from './live-ui/liveUiFontSize';
import { getTabCycleModelIds } from './model/modelCatalog';
import { resolveGeminiTranslationModelId } from './model/modelTranslation';
import { findShortcutConflict, formatShortcut, getShortcutBinding } from './platform/keyboardShortcuts';
import { getAvailableSettingsSearchCatalog } from './settingsSearch';
import { THEME_LABEL_KEYS } from './theme/themeMode';
import { buildProviderAwareModelList } from './third-party/thirdPartyApiProviders';

// Only settings with a preference control belong here. Never enumerate the saved
// object: credentials, endpoints and user-managed integrations are not preferences.
const fields = {
  'models-system-prompt': 'systemInstruction',
  'models-temperature': 'temperature',
  'models-top-p': 'topP',
  'models-top-k': 'topK',
  'models-max-output-tokens': 'maxOutputTokens',
  'models-stop-sequences': 'stopSequences',
  'models-presence-penalty': 'presencePenalty',
  'models-frequency-penalty': 'frequencyPenalty',
  'models-seed': 'seed',
  'models-media-resolution': 'mediaResolution',
  'models-raw-mode': 'isRawModeEnabled',
  'models-hide-thinking': 'hideThinkingInContext',
  'models-always-keep-thinking': 'alwaysKeepThinkingInContext',
  'models-tts-voice': 'ttsVoice',
  'models-transcription-model': 'transcriptionModelId',
  'models-translation-input-language': 'translationTargetLanguage',
  'models-translation-thought-language': 'thoughtTranslationTargetLanguage',
  'models-translation-input-model': 'inputTranslationModelId',
  'models-translation-thought-model': 'thoughtTranslationModelId',
  'models-auto-title': 'isAutoTitleEnabled',
  'models-auto-title-emoji': 'autoTitleIncludeEmoji',
  'models-auto-title-length': 'autoTitleLength',
  'models-auto-title-custom-prompt': 'autoTitleCustomPrompt',
  'interface-theme': 'themeId',
  'interface-language': 'language',
  'interface-reading-font': 'readingFontFamily',
  'interface-font-size': 'baseFontSize',
  'interface-show-translate': 'showInputTranslationButton',
  'interface-show-paste': 'showInputPasteButton',
  'interface-show-clear': 'showInputClearButton',
  'interface-show-voice': 'showVoiceInputButton',
  'interface-streaming': 'isStreamingEnabled',
  'interface-suggestions': 'isSuggestionsEnabled',
  'interface-auto-scroll': 'isAutoScrollOnSendEnabled',
  'interface-token-stats': 'showMessageTokenStats',
  'interface-paste-markdown': 'isPasteRichTextAsMarkdownEnabled',
  'interface-paste-file': 'isPasteAsTextFileEnabled',
  'interface-copy-format': 'isCopySelectionFormattingEnabled',
  'interface-expand-code': 'expandCodeBlocksByDefault',
  'interface-auto-preview': 'autoOpenHtmlPreview',
  'interface-mermaid': 'isMermaidRenderingEnabled',
  'interface-graphviz': 'isGraphvizRenderingEnabled',
  'interface-completion-notification': 'isCompletionNotificationEnabled',
  'interface-completion-sound': 'isCompletionSoundEnabled',
  'interface-completion-sound-background-only': 'isCompletionSoundBackgroundOnly',
  'interface-audio-compression': 'isAudioCompressionEnabled',
  'data-enable-logging': 'isLoggingEnabled',
} as const satisfies Record<string, keyof AppSettings>;

const titleOptions = [
  ['models-auto-title-emoji', 'settingsAutoTitleIncludeEmojiLabel'],
  ['models-auto-title-length', 'settingsAutoTitleLengthLabel'],
  ['models-auto-title-custom-prompt', 'settingsAutoTitleCustomPromptLabel'],
] as const;

type Field = (typeof fields)[keyof typeof fields];
type Translate = (key: string) => string;

export interface ModifiedSetting extends SettingsSearchEntry {
  reset: Partial<AppSettings>;
  currentValue?: string;
  defaultValue?: string;
  conflict?: string;
}

function fieldValue(key: Field, settings: AppSettings, customModels: ModelOption[] | null) {
  switch (key) {
    case 'frequencyPenalty':
    case 'presencePenalty':
      return settings[key] || undefined;
    case 'stopSequences':
      return settings.stopSequences?.length || undefined;
    case 'inputTranslationModelId':
    case 'thoughtTranslationModelId':
      return resolveGeminiTranslationModelId(settings[key], customModels);
    default:
      return settings[key] ?? DEFAULT_APP_SETTINGS[key];
  }
}

// Format known values only. Prompt text, model IDs and stop sequences are private.
function displayValue(key: Field, settings: AppSettings, t: Translate): string | undefined {
  const value = settings[key];
  if (typeof value === 'boolean') return t(value ? 'enabled' : 'disabled');
  if (typeof value === 'number') {
    return key === 'baseFontSize' ? `${value}px` : String(value);
  }
  switch (key) {
    case 'themeId':
      return t(THEME_LABEL_KEYS[settings.themeId]);
    case 'language':
      return settings.language === 'system'
        ? t('settingsLanguageSystem')
        : LANGUAGE_META[settings.language]?.nativeLabel;
    case 'readingFontFamily':
      return t(value === 'serif' ? 'settingsReadingFontSerif' : 'settingsReadingFontSans');
    case 'translationTargetLanguage':
    case 'thoughtTranslationTargetLanguage': {
      const option = TRANSLATION_TARGET_LANGUAGE_OPTIONS.find((option) => option.value === value);
      return option && t(option.labelKey);
    }
    case 'autoTitleLength':
      return t(
        value === 'concise'
          ? 'settingsAutoTitleLengthConcise'
          : value === 'detailed'
            ? 'settingsAutoTitleLengthDetailed'
            : 'settingsAutoTitleLengthStandard',
      );
  }
  return undefined;
}

function getShortcutChanges(settings: AppSettings, t: Translate) {
  const changes = new Map<string, Pick<ModifiedSetting, 'reset' | 'currentValue' | 'defaultValue' | 'conflict'>>();
  const disabled = new Set(settings.disabledShortcutIds);
  for (const shortcut of SHORTCUT_REGISTRY) {
    const { id, defaultKey } = shortcut;
    const binding = getShortcutBinding(id, settings);
    if (binding === defaultKey && !disabled.has(id)) continue;
    const conflict = findShortcutConflict(shortcut, defaultKey, settings, disabled);
    const customShortcuts = { ...settings.customShortcuts };
    delete customShortcuts[id];
    const defaultValue = formatShortcut(defaultKey).join(' + ') || t('disabled');
    changes.set(`shortcut-${id}`, {
      reset: { customShortcuts, disabledShortcutIds: [...disabled].filter((other) => other !== id) },
      currentValue: disabled.has(id) || !binding ? t('disabled') : formatShortcut(binding).join(' + '),
      defaultValue,
      conflict: conflict
        ? interpolate(t('shortcutsBindingConflict'), { action: t(conflict.labelKey), key: defaultValue })
        : undefined,
    });
  }
  return changes;
}

export function getModifiedSettings(
  settings: AppSettings,
  customModels: ModelOption[] | null,
  availableModels: ModelOption[],
  t: Translate,
): ModifiedSetting[] {
  const defaults = DEFAULT_APP_SETTINGS;
  const changes: ModifiedSetting[] = [];
  const available = new Set(getAvailableSettingsSearchCatalog(settings).map(({ id }) => id));
  const shortcuts = getShortcutChanges(settings, t);
  const addField = (entry: SettingsSearchEntry, key: Field) => {
    if (fieldValue(key, settings, customModels) === fieldValue(key, defaults, customModels)) return;
    changes.push({
      ...entry,
      reset: { [key]: defaults[key] },
      currentValue: displayValue(key, settings, t),
      defaultValue: displayValue(key, defaults, t),
    });
  };

  for (const item of SETTINGS_SEARCH_CATALOG) {
    const { id } = item;
    // A different model can hide settings that users still want to restore.
    const entry: SettingsSearchEntry = available.has(id)
      ? item
      : { ...item, tab: 'general', targetId: 'models-primary' };
    if (Object.hasOwn(fields, id)) addField(entry, fields[id as keyof typeof fields]);
    if (id === 'models-primary') {
      const modelId = getDefaultSettingsModelId(customModels);
      if (settings.modelId !== modelId || resolveChatApiRoute(settings, settings).apiMode === 'third-party') {
        changes.push({ ...entry, reset: { modelId, providerId: GEMINI_PROVIDER_ID } });
      }
    } else if (id === 'selectionAskModel') {
      const { selectionAskModelId, selectionAskProviderId } = defaults;
      if (
        (settings.selectionAskModelId ?? selectionAskModelId) !== selectionAskModelId ||
        (settings.selectionAskProviderId ?? GEMINI_PROVIDER_ID) !== GEMINI_PROVIDER_ID
      ) {
        changes.push({ ...entry, reset: { selectionAskModelId, selectionAskProviderId } });
      }
    } else if (id === 'interface-live-artifacts-font' && !followsReadingSize(settings)) {
      changes.push({
        ...entry,
        currentValue: `${resolveLiveUiFontSize(settings)}px`,
        defaultValue: t('settingsFollowReadingSize'),
        reset: {
          liveArtifactsFollowReadingSize: true,
          liveArtifactsCustomFontSize: defaults.liveArtifactsCustomFontSize,
        },
      });
    } else if (id === 'models-live-artifacts' && isOpenUiCustomPrompt(getLiveArtifactsSystemPromptOverride(settings))) {
      changes.push({
        ...entry,
        reset: { liveArtifactsSystemPrompt: '', liveArtifactsSystemPrompts: { inline: '' } },
      });
    } else if (id === 'models-auto-title') {
      for (const [childId, labelKey] of titleOptions) {
        const targetId = entry.targetId ?? (settings.isAutoTitleEnabled ? childId : id);
        addField({ id: childId, tab: entry.tab, targetId, labelKey, groupKey: entry.labelKey }, fields[childId]);
      }
    } else if (id === 'gemini-safety') {
      const thresholds = new Map(settings.safetySettings?.map(({ category, threshold }) => [category, threshold]));
      for (const original of DEFAULT_SAFETY_SETTINGS) {
        const { category, threshold } = original;
        if ((thresholds.get(category) ?? threshold) === threshold) continue;
        const safetySettings = settings.safetySettings?.map((setting) =>
          setting.category === category ? original : setting,
        );
        changes.push({
          id: `${id}-${category}`,
          tab: item.tab,
          labelKey: CATEGORY_TRANSLATION_KEYS[category],
          groupKey: item.labelKey,
          reset: { safetySettings },
        });
      }
    } else if (id === 'data-files-strategy') {
      for (const [key, labelKey] of FILE_STRATEGY_TYPES) {
        const original = defaults.filesApiConfig[key];
        const current = settings.filesApiConfig?.[key] ?? original;
        if (current === original) continue;
        changes.push({
          id: `${id}-${key}`,
          tab: item.tab,
          labelKey,
          groupKey: item.labelKey,
          currentValue: t(current ? 'settingsFileStrategyPreferApi' : 'settingsFileStrategyPreferInline'),
          defaultValue: t(original ? 'settingsFileStrategyPreferApi' : 'settingsFileStrategyPreferInline'),
          reset: { filesApiConfig: { ...settings.filesApiConfig, [key]: original } },
        });
      }
    } else if (id === 'shortcuts-cycle-models' && settings.tabModelCycleIds?.length) {
      const models = buildProviderAwareModelList(settings, availableModels);
      const original = getTabCycleModelIds(models);
      const current = getTabCycleModelIds(models, settings.tabModelCycleIds);
      if (current.length !== original.length || current.some((model, index) => model !== original[index])) {
        changes.push({ ...item, reset: { tabModelCycleIds: undefined } });
      }
    } else {
      const shortcut = shortcuts.get(id);
      if (shortcut) changes.push({ ...item, ...shortcut });
    }
  }
  return changes;
}
