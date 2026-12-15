import { SHORTCUT_REGISTRY } from './shortcuts';
import type { SettingsTab } from '@/stores/settingsUiStore';

export interface SettingsSearchEntry {
  /** Stable id used for scroll targeting via `data-settings-item`. */
  id: string;
  tab: SettingsTab;
  /** Primary label translation key. */
  labelKey: string;
  /** Alternative names users may type. */
  aliasKeys?: readonly string[];
  /** Optional secondary text (tooltip / description). */
  descriptionKey?: string;
  /** Optional group / section heading key shown as a breadcrumb. */
  groupKey?: string;
  /** Visible control to focus when this entry's own control is unavailable. */
  targetId?: string;
}

const interfaceEntries: SettingsSearchEntry[] = [
  { id: 'interface-theme', tab: 'interface', labelKey: 'settingsTheme', groupKey: 'settingsTabInterface' },
  { id: 'interface-language', tab: 'interface', labelKey: 'settingsLanguage', groupKey: 'settingsTabInterface' },
  {
    id: 'interface-reading-font',
    tab: 'interface',
    labelKey: 'settingsReadingFont',
    descriptionKey: 'settingsReadingFontTooltip',
    groupKey: 'settingsTabInterface',
  },
  { id: 'interface-font-size', tab: 'interface', labelKey: 'settingsFontSize', groupKey: 'settingsTabInterface' },
  { id: 'interface-live-preview', tab: 'interface', labelKey: 'settingsLivePreviewTitle' },
  {
    id: 'interface-live-artifacts-font',
    tab: 'interface',
    labelKey: 'settingsLiveArtifactsFontSize',
    descriptionKey: 'settingsLiveArtifactsFontSizeTooltip',
    groupKey: 'settingsTabInterface',
  },
  {
    id: 'interface-input-toolbar',
    tab: 'models',
    labelKey: 'settingsInputToolbar',
    groupKey: 'settingsTabInterface',
  },
  {
    id: 'interface-show-translate',
    tab: 'models',
    labelKey: 'settingsShowInputTranslationButtonLabel',
    descriptionKey: 'settingsShowInputTranslationButtonTooltip',
    groupKey: 'settingsInputToolbar',
  },
  {
    id: 'interface-show-paste',
    tab: 'models',
    labelKey: 'settingsShowInputPasteButtonLabel',
    descriptionKey: 'settingsShowInputPasteButtonTooltip',
    groupKey: 'settingsInputToolbar',
  },
  {
    id: 'interface-show-clear',
    tab: 'models',
    labelKey: 'settingsShowInputClearButtonLabel',
    descriptionKey: 'settingsShowInputClearButtonTooltip',
    groupKey: 'settingsInputToolbar',
  },
  {
    id: 'interface-show-voice',
    tab: 'models',
    labelKey: 'settingsShowVoiceInputButtonLabel',
    descriptionKey: 'settingsShowVoiceInputButtonTooltip',
    groupKey: 'settingsInputToolbar',
  },
  {
    id: 'interface-chat-behavior',
    tab: 'models',
    labelKey: 'settingsChatBehavior',
    groupKey: 'settingsTabInterface',
  },
  {
    id: 'interface-streaming',
    tab: 'models',
    labelKey: 'headerStream',
    groupKey: 'settingsChatBehavior',
  },
  {
    id: 'interface-suggestions',
    tab: 'models',
    labelKey: 'settingsEnableSuggestionsLabel',
    descriptionKey: 'settingsEnableSuggestionsTooltip',
    groupKey: 'settingsChatBehavior',
  },
  {
    id: 'interface-auto-scroll',
    tab: 'models',
    labelKey: 'settingsAutoScrollOnSendLabel',
    groupKey: 'settingsChatBehavior',
  },
  {
    id: 'interface-token-stats',
    tab: 'models',
    labelKey: 'settingsShowMessageTokenStatsLabel',
    descriptionKey: 'settingsShowMessageTokenStatsTooltip',
    groupKey: 'settingsChatBehavior',
  },
  {
    id: 'interface-clipboard',
    tab: 'models',
    labelKey: 'settingsClipboardInput',
    groupKey: 'settingsTabInterface',
  },
  {
    id: 'interface-paste-markdown',
    tab: 'models',
    labelKey: 'settingsPasteRichTextAsMarkdownLabel',
    descriptionKey: 'settingsPasteRichTextAsMarkdownTooltip',
    groupKey: 'settingsClipboardInput',
  },
  {
    id: 'interface-paste-file',
    tab: 'models',
    labelKey: 'settingsPasteAsTextFileLabel',
    descriptionKey: 'settingsPasteAsTextFileTooltip',
    groupKey: 'settingsClipboardInput',
  },
  {
    id: 'interface-copy-format',
    tab: 'models',
    labelKey: 'settingsCopySelectionFormattingLabel',
    descriptionKey: 'settingsCopySelectionFormattingTooltip',
    groupKey: 'settingsClipboardInput',
  },
  {
    id: 'interface-rendering',
    tab: 'interface',
    labelKey: 'settingsRenderingPreview',
    groupKey: 'settingsTabInterface',
  },
  {
    id: 'interface-expand-code',
    tab: 'interface',
    labelKey: 'settingsExpandCodeBlocksByDefaultLabel',
    groupKey: 'settingsRenderingPreview',
  },
  {
    id: 'interface-auto-preview',
    tab: 'interface',
    labelKey: 'settingsAutoFullscreenHtmlLabel',
    descriptionKey: 'settingsAutoFullscreenHtmlTooltip',
    groupKey: 'settingsRenderingPreview',
  },
  {
    id: 'interface-mermaid',
    tab: 'interface',
    labelKey: 'settingsEnableMermaidRenderingLabel',
    descriptionKey: 'settingsEnableMermaidRenderingTooltip',
    groupKey: 'settingsRenderingPreview',
  },
  {
    id: 'interface-graphviz',
    tab: 'interface',
    labelKey: 'settingsEnableGraphvizRenderingLabel',
    descriptionKey: 'settingsEnableGraphvizRenderingTooltip',
    groupKey: 'settingsRenderingPreview',
  },
  {
    id: 'interface-notifications',
    tab: 'interface',
    labelKey: 'settingsNotificationsFeedback',
    groupKey: 'settingsTabInterface',
  },
  {
    id: 'interface-completion-notification',
    tab: 'interface',
    labelKey: 'settingsEnableCompletionNotificationLabel',
    descriptionKey: 'settingsEnableCompletionNotificationTooltip',
    groupKey: 'settingsNotificationsFeedback',
  },
  {
    id: 'interface-completion-sound',
    tab: 'interface',
    labelKey: 'settingsEnableCompletionSoundLabel',
    descriptionKey: 'settingsEnableCompletionSoundTooltip',
    groupKey: 'settingsNotificationsFeedback',
  },
  {
    id: 'interface-completion-sound-background-only',
    tab: 'interface',
    labelKey: 'settingsCompletionSoundBackgroundOnlyLabel',
    descriptionKey: 'settingsCompletionSoundBackgroundOnlyTooltip',
    groupKey: 'settingsNotificationsFeedback',
  },
  {
    id: 'interface-audio-compression',
    tab: 'models',
    labelKey: 'settingsAudioCompressionLabel',
    descriptionKey: 'settingsAudioCompressionTooltip',
    groupKey: 'settingsInputToolbar',
  },
];

const modelsEntries: SettingsSearchEntry[] = [
  {
    id: 'models-primary',
    tab: 'general',
    aliasKeys: ['settingsNewChatModel'],
    labelKey: 'settingsDefaultModel',
    descriptionKey: 'settingsGenerationDefaultScope',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-system-prompt',
    tab: 'models',
    labelKey: 'settingsSystemPrompt',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-advanced-mode',
    tab: 'models',
    labelKey: 'settingsAdvancedMode',
    descriptionKey: 'settingsAdvancedGenerationHint',
  },
  {
    id: 'models-temperature',
    tab: 'models',
    labelKey: 'settingsTemperature',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-top-p',
    tab: 'models',
    labelKey: 'settingsTopP',
    descriptionKey: 'chatBehaviorTopPTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-top-k',
    tab: 'models',
    labelKey: 'settingsTopK',
    descriptionKey: 'settingsTopKTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-max-output-tokens',
    tab: 'models',
    labelKey: 'settingsMaxOutputTokens',
    descriptionKey: 'settingsMaxOutputTokensTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-stop-sequences',
    tab: 'models',
    labelKey: 'settingsStopSequences',
    descriptionKey: 'settingsStopSequencesTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-presence-penalty',
    tab: 'models',
    labelKey: 'settingsPresencePenalty',
    descriptionKey: 'settingsPresencePenaltyTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-frequency-penalty',
    tab: 'models',
    labelKey: 'settingsFrequencyPenalty',
    descriptionKey: 'settingsFrequencyPenaltyTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-seed',
    tab: 'models',
    labelKey: 'settingsSeed',
    descriptionKey: 'settingsSeedTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-media-resolution',
    tab: 'models',
    labelKey: 'settingsMediaResolution',
    descriptionKey: 'settingsMediaResolutionTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-raw-mode',
    tab: 'models',
    labelKey: 'settingsRawModeLabel',
    descriptionKey: 'settingsRawModeTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-hide-thinking',
    tab: 'models',
    labelKey: 'settingsHideThinkingInContextLabel',
    descriptionKey: 'settingsHideThinkingInContextTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-always-keep-thinking',
    tab: 'models',
    labelKey: 'settingsAlwaysKeepThinkingInContextLabel',
    descriptionKey: 'settingsAlwaysKeepThinkingInContextTooltip',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-transcription-model',
    tab: 'voice',
    labelKey: 'chatBehaviorVoiceModelLabel',
    groupKey: 'settingsVoiceSectionTitle',
  },
  {
    id: 'models-tts-voice',
    tab: 'voice',
    labelKey: 'settingsTtsVoice',
    groupKey: 'settingsTabLanguageVoice',
  },
  {
    id: 'models-translation',
    tab: 'translation',
    labelKey: 'settingsTranslationSectionTitle',
    groupKey: 'settingsTabLanguageVoice',
  },
  {
    id: 'models-translation-input-language',
    tab: 'translation',
    labelKey: 'settingsInputTranslationLanguageLabel',
    aliasKeys: ['settingsInputTranslationSectionTitle'],
    groupKey: 'settingsTabLanguageVoice',
  },
  {
    id: 'models-translation-input-model',
    tab: 'translation',
    labelKey: 'settingsInputTranslationModelLabel',
    groupKey: 'settingsTabLanguageVoice',
  },
  {
    id: 'models-translation-thought-language',
    tab: 'translation',
    labelKey: 'settingsThoughtTranslationTargetLanguageLabel',
    aliasKeys: ['settingsThoughtTranslationSectionTitle'],
    groupKey: 'settingsTabLanguageVoice',
  },
  {
    id: 'models-translation-thought-model',
    tab: 'translation',
    labelKey: 'settingsThoughtTranslationModelLabel',
    groupKey: 'settingsTabLanguageVoice',
  },
  {
    id: 'models-live-artifacts',
    tab: 'liveUi',
    labelKey: 'settingsLiveArtifactsSystemPromptLabel',
    aliasKeys: ['settingsTabLiveArtifacts', 'suggestionHtmlTitle'],
    descriptionKey: 'settingsLiveArtifactsSystemPromptHelp',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'selectionAskModel',
    tab: 'models',
    labelKey: 'selectionAskModel',
    descriptionKey: 'selectionAskModelDesc',
    groupKey: 'settingsTabModels',
  },
  {
    id: 'models-auto-title',
    tab: 'models',
    labelKey: 'settingsAutoTitleCardTitle',
    aliasKeys: ['isAutoTitleEnabled'],
    descriptionKey: 'settingsAutoTitleCardDesc',
    groupKey: 'settingsTabModels',
  },
];

const geminiEntries: SettingsSearchEntry[] = [
  {
    id: 'gemini-models',
    tab: 'geminiModels',
    labelKey: 'settingsSearchGeminiModels',
    aliasKeys: ['settingsOpenAICompatibleModelId', 'settingsManageModels'],
    groupKey: 'settingsTabGemini',
  },
  {
    id: 'api-config',
    tab: 'gemini',
    labelKey: 'settingsApiConfig',
    groupKey: 'settingsTabGemini',
  },
  {
    id: 'api-custom-settings',
    tab: 'gemini',
    labelKey: 'settingsUseCustomApi',
  },
  {
    id: 'api-key',
    tab: 'gemini',
    labelKey: 'settingsApiKey',
    descriptionKey: 'settingsApiKeyHelpText',
  },
  {
    id: 'api-dedicated-keys',
    tab: 'gemini',
    labelKey: 'apiConfigDedicatedKeys',
  },
  {
    id: 'api-live-key',
    tab: 'gemini',
    labelKey: 'settingsLiveApiKey',
    descriptionKey: 'settingsLiveApiKeyHelp',
    groupKey: 'apiConfigDedicatedKeys',
  },
  {
    id: 'api-embedding-key',
    tab: 'gemini',
    labelKey: 'settingsEmbeddingApiKey',
    descriptionKey: 'settingsEmbeddingApiKeyHelp',
    groupKey: 'apiConfigDedicatedKeys',
  },
  {
    id: 'api-connection-test',
    tab: 'gemini',
    labelKey: 'apiConfigTestConnection',
    aliasKeys: ['settingsTestConnection'],
    descriptionKey: 'settingsApiTestModel',
  },
  {
    id: 'api-request-settings',
    tab: 'gemini',
    labelKey: 'apiConfigRequestSettings',
  },
  {
    id: 'server-access-password',
    tab: 'gemini',
    labelKey: 'settingsServerAccessPassword',
    descriptionKey: 'settingsServerAccessPasswordHelp',
    groupKey: 'settingsTabGemini',
  },
  {
    id: 'api-proxy',
    tab: 'gemini',
    labelKey: 'settingsApiProxyLabel',
    groupKey: 'settingsTabGemini',
  },
  {
    id: 'gemini-safety',
    tab: 'gemini',
    labelKey: 'safetyTitle',
    descriptionKey: 'safetyDescription',
    groupKey: 'settingsTabGemini',
  },
];

const mcpEntries: SettingsSearchEntry[] = [
  {
    id: 'mcp-root',
    tab: 'mcp',
    labelKey: 'settingsMcpTitle',
    descriptionKey: 'settingsMcpDescription',
    groupKey: 'settingsTabMcp',
  },
  {
    id: 'mcp-transport',
    tab: 'mcp',
    labelKey: 'settingsMcpTransport',
    groupKey: 'settingsMcpTitle',
  },
];

export const FILE_STRATEGY_TYPES = [
  ['images', 'settingsFilesApiImages'],
  ['pdfs', 'settingsFilesApiPdfs'],
  ['audio', 'settingsFilesApiAudio'],
  ['video', 'settingsFilesApiVideo'],
  ['text', 'settingsFilesApiText'],
] as const;

const dataEntries: SettingsSearchEntry[] = [
  {
    id: 'data-history-privacy',
    tab: 'data',
    labelKey: 'historyPrivacyMode',
  },
  {
    id: 'data-import-export',
    tab: 'data',
    labelKey: 'settingsDataImportsExports',
    groupKey: 'settingsTabData',
  },
  {
    id: 'data-settings',
    tab: 'data',
    labelKey: 'settingsDataSettings',
    groupKey: 'settingsDataImportsExports',
  },
  {
    id: 'data-providers',
    tab: 'data',
    labelKey: 'settingsDataProviders',
    groupKey: 'settingsDataImportsExports',
  },
  {
    id: 'data-history',
    tab: 'data',
    labelKey: 'settingsDataHistory',
    groupKey: 'settingsDataImportsExports',
  },
  {
    id: 'data-scenarios',
    tab: 'data',
    labelKey: 'settingsDataScenarios',
    groupKey: 'settingsDataImportsExports',
  },
  {
    id: 'data-files-strategy',
    tab: 'data',
    labelKey: 'settingsFilesApiTitle',
    descriptionKey: 'settingsFilesApiDesc',
    groupKey: 'settingsTabData',
  },
  {
    id: 'data-system-tools',
    tab: 'data',
    labelKey: 'settingsSystemTools',
    groupKey: 'settingsTabData',
  },
  {
    id: 'data-logs',
    tab: 'data',
    labelKey: 'settingsViewLogsAndUsage',
    groupKey: 'settingsSystemTools',
  },
  {
    id: 'data-clear-logs',
    tab: 'data',
    labelKey: 'settingsClearLogs',
    descriptionKey: 'settingsClearLogsScope',
    groupKey: 'settingsSystemTools',
  },
  {
    id: 'data-enable-logging',
    tab: 'data',
    labelKey: 'settingsEnableLogging',
    descriptionKey: 'settingsEnableLoggingDescription',
    groupKey: 'settingsSystemTools',
  },
  {
    id: 'data-install-app',
    tab: 'data',
    labelKey: 'settingsInstallApp',
    groupKey: 'settingsSystemTools',
  },
  {
    id: 'data-danger',
    tab: 'data',
    labelKey: 'settingsDangerZone',
    groupKey: 'settingsTabData',
  },
  {
    id: 'data-reset',
    tab: 'data',
    labelKey: 'settingsReset',
    descriptionKey: 'settingsResetConfirm',
    groupKey: 'settingsDangerZone',
  },
  {
    id: 'data-clear-history',
    tab: 'data',
    labelKey: 'settingsClearHistory',
    descriptionKey: 'settingsClearHistoryConfirm',
    groupKey: 'settingsDangerZone',
  },
  {
    id: 'data-clear-cache',
    tab: 'data',
    labelKey: 'settingsClearCache',
    descriptionKey: 'settingsClearCacheConfirm',
    groupKey: 'settingsDangerZone',
  },
];

const shortcutCategoryKeys: Record<string, string> = {
  general: 'shortcutsGeneralTitle',
  input: 'shortcutsChatInputTitle',
  global: 'shortcutsGlobalTitle',
};

const shortcutsEntries: SettingsSearchEntry[] = [
  ...SHORTCUT_REGISTRY.map((item) => ({
    id: `shortcut-${item.id}`,
    tab: 'shortcuts' as const,
    labelKey: String(item.labelKey),
    groupKey: shortcutCategoryKeys[item.category] ?? 'settingsTabShortcuts',
  })),
  {
    id: 'shortcuts-cycle-models',
    tab: 'shortcuts',
    labelKey: 'shortcutsCycleModelsScopeTitle',
    groupKey: 'shortcutsChatInputTitle',
  },
];

const aboutEntries: SettingsSearchEntry[] = [
  {
    id: 'about-root',
    tab: 'about',
    labelKey: 'aboutTitle',
    descriptionKey: 'aboutDescription',
    groupKey: 'settingsTabAbout',
  },
  {
    id: 'about-github',
    tab: 'about',
    labelKey: 'aboutViewOnGithub',
    groupKey: 'settingsTabAbout',
  },
];

const providerDetailEntries: SettingsSearchEntry[] = [
  {
    id: 'providers-api-key',
    tab: 'providers',
    labelKey: 'thirdPartyApiKeyLabel',
    groupKey: 'settingsTabProviders',
  },
  {
    id: 'providers-api-address',
    tab: 'providers',
    labelKey: 'thirdPartyApiUrlLabel',
    groupKey: 'settingsTabProviders',
  },
  {
    id: 'providers-connection-test',
    tab: 'providers',
    labelKey: 'thirdPartyTestConnection',
    groupKey: 'settingsTabProviders',
  },
  {
    id: 'providers-endpoint-headers',
    tab: 'providers',
    labelKey: 'thirdPartyConfigureEndpointAndHeaders',
    groupKey: 'settingsTabProviders',
  },
  {
    id: 'providers-models',
    tab: 'providers',
    labelKey: 'settingsSearchThirdPartyModels',
    aliasKeys: ['settingsOpenAICompatibleModelId'],
    groupKey: 'settingsTabProviders',
  },
];

export const PROVIDER_DETAIL_SETTINGS_ITEM_IDS = new Set(providerDetailEntries.map(({ id }) => id));

const providerEntries: SettingsSearchEntry[] = [
  {
    id: 'providers-root',
    tab: 'providers',
    labelKey: 'settingsTabProviders',
    descriptionKey: 'apiThirdPartyRedirectDesc',
    groupKey: 'settingsTabProviders',
  },
  {
    id: 'providers-add',
    tab: 'providers',
    labelKey: 'thirdPartyAddConnectionTitle',
    groupKey: 'settingsTabProviders',
  },
  ...providerDetailEntries,
];

/** Flat catalog of settings destinations for in-modal search. */
export const SETTINGS_SEARCH_CATALOG: SettingsSearchEntry[] = [
  ...modelsEntries,
  ...geminiEntries,
  ...providerEntries,
  ...mcpEntries,
  ...interfaceEntries,
  ...dataEntries,
  ...shortcutsEntries,
  ...aboutEntries,
];

/** DOM id of the container holding the rendered search results. */
export const SETTINGS_SEARCH_RESULTS_ID = 'settings-search-results';

/** DOM id of the flat-index result option, referenced by aria-activedescendant. */
export const settingsSearchOptionId = (index: number): string => `settings-search-option-${index}`;
