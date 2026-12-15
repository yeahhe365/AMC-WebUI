export const SETTINGS_TABS = ['general', 'gemini', 'models', 'interface', 'tools', 'data', 'about'] as const;
export type SettingsCategory = (typeof SETTINGS_TABS)[number];

/** Subpages are also valid destinations for saved positions and search results. */
export const SETTINGS_PARENT = {
  api: 'gemini',
  providers: 'gemini',
  geminiModels: 'gemini',
  mcp: 'tools',
  shortcuts: 'tools',
  liveUi: 'models',
  translation: 'models',
  voice: 'models',
} as const satisfies Record<string, SettingsCategory>;
export type SettingsTab = SettingsCategory | keyof typeof SETTINGS_PARENT;
export type SettingsTabDescriptor = { id: SettingsCategory; labelKey: string };

export function getSettingsCategory(tab: SettingsTab): SettingsCategory {
  return Object.hasOwn(SETTINGS_PARENT, tab)
    ? SETTINGS_PARENT[tab as keyof typeof SETTINGS_PARENT]
    : (tab as SettingsCategory);
}

export const SETTINGS_TAB_LABEL_KEYS: Record<SettingsTab, string> = {
  general: 'settingsCommon',
  gemini: 'settingsConnections',
  providers: 'settingsTabProviders',
  geminiModels: 'settingsManageModels',
  models: 'settingsConversation',
  interface: 'settingsAppearance',
  api: 'settingsConnections',
  tools: 'settingsTools',
  mcp: 'settingsTabMcp',
  data: 'settingsPrivacyData',
  shortcuts: 'settingsTabShortcuts',
  about: 'settingsAboutApp',
  liveUi: 'settingsTabLiveArtifacts',
  translation: 'settingsTranslationSectionTitle',
  voice: 'settingsVoiceSectionTitle',
};
