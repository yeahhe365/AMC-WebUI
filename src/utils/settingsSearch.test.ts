import { describe, expect, it } from 'vitest';
import { ensureFeatureTranslations } from '@/i18n/featureTranslations';
import { getTranslator } from '@/i18n/coreTranslations';
import { SETTINGS_TAB_LABEL_KEYS } from '@/constants/settingsTabs';
import type { SettingsSearchEntry } from '@/constants/settingsSearchCatalog';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { getAvailableSettingsSearchCatalog, searchSettingsCatalog } from './settingsSearch';

describe('searchSettingsCatalog', () => {
  it('omits generation parameters for transcription models', async () => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('en');
    const transcribeCatalog = getAvailableSettingsSearchCatalog({
      ...DEFAULT_APP_SETTINGS,
      modelId: 'gemini-3.5-transcribe',
    });
    const chatCatalog = getAvailableSettingsSearchCatalog({
      ...DEFAULT_APP_SETTINGS,
      modelId: 'gemini-4-hydrogen',
    });

    expect(searchSettingsCatalog('Top K', t, transcribeCatalog)).toEqual([]);
    expect(searchSettingsCatalog('Top K', t, chatCatalog).map((result) => result.id)).toContain('models-top-k');
  });
  it('matches interface toggles by English and Chinese labels', async () => {
    await ensureFeatureTranslations('settings');
    const tEn = getTranslator('en');
    const tZh = getTranslator('zh');

    const mermaidResults = searchSettingsCatalog('mermaid', tEn);
    expect(mermaidResults.some((result) => result.id === 'interface-mermaid')).toBe(true);

    const zhResults = searchSettingsCatalog('流式', tZh);
    expect(zhResults.some((result) => result.id === 'interface-streaming')).toBe(true);
  });

  it('matches across tabs and returns empty for blank queries', async () => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('en');

    expect(searchSettingsCatalog('   ', t)).toEqual([]);

    const apiResults = searchSettingsCatalog('proxy', t);
    // Files API / third-party / API config should still surface for related terms
    const mcpResults = searchSettingsCatalog('MCP', t);
    expect(mcpResults.some((result) => result.tab === 'mcp')).toBe(true);

    const dataResults = searchSettingsCatalog('reset', t);
    expect(dataResults.some((result) => result.id === 'data-reset')).toBe(true);

    const shortcutResults = searchSettingsCatalog('cycle models', t);
    expect(shortcutResults.some((result) => result.tab === 'shortcuts')).toBe(true);

    // Ensure multi-tab coverage exists in catalog
    expect(apiResults.length + mcpResults.length + dataResults.length).toBeGreaterThan(0);
  });

  it('populates tabLabel from the target tab label key', async () => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('en');

    const results = searchSettingsCatalog('proxy', t);
    expect(results.length).toBeGreaterThan(0);
    for (const result of results) {
      expect(result.tabLabel).toBe(t(SETTINGS_TAB_LABEL_KEYS[result.tab]));
      expect(result.tabLabel.length).toBeGreaterThan(0);
    }
  });

  it('matches multi-word queries with terms in any order', async () => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('en');

    // "Clear History" label — the reversed word order must still match.
    const reversed = searchSettingsCatalog('history clear', t);
    expect(reversed.some((result) => result.id === 'data-clear-history')).toBe(true);
  });

  it('matches multi-word queries with terms split across label and group', async () => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('en');

    // "streaming" lives in the label, "behavior" in the group heading.
    const results = searchSettingsCatalog('streaming behavior', t);
    expect(results.some((result) => result.id === 'interface-streaming')).toBe(true);
  });

  it('requires every term of a multi-word query to match', async () => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('en');

    const results = searchSettingsCatalog('streaming nonexistent-term', t);
    expect(results.some((result) => result.id === 'interface-streaming')).toBe(false);
  });

  it('prefers exact titles over title prefixes, IDs, and descriptions', () => {
    const texts: Record<string, string> = {
      'label-primary': 'Notifications',
      'label-exact': 'Notification',
      'label-internal': 'Preferences',
      'label-secondary': 'Sounds',
      'desc-secondary': 'notification feedback sounds',
    };
    const t = (key: string) => texts[key] ?? key;
    const catalog: SettingsSearchEntry[] = [
      { id: 'entry-secondary', tab: 'interface', labelKey: 'label-secondary', descriptionKey: 'desc-secondary' },
      { id: 'notification-options', tab: 'interface', labelKey: 'label-internal' },
      { id: 'entry-primary', tab: 'interface', labelKey: 'label-primary' },
      { id: 'entry-exact', tab: 'interface', labelKey: 'label-exact' },
    ];

    const results = searchSettingsCatalog('notification', t, catalog);

    expect(results.map((result) => result.id)).toEqual([
      'entry-exact',
      'entry-primary',
      'entry-secondary',
      'notification-options',
    ]);
  });
});
