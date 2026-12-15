import { describe, expect, it } from 'vitest';
import { ensureFeatureTranslations } from '@/i18n/featureTranslations';
import { getTranslator } from '@/i18n/coreTranslations';
import { SETTINGS_TAB_LABEL_KEYS } from '@/constants/settingsTabs';
import type { SettingsSearchEntry } from '@/constants/settingsSearchCatalog';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { createThirdPartyConnection } from '@/test/data/factories';
import { getAvailableSettingsSearchCatalog, searchSettingsCatalog } from './settingsSearch';

describe('searchSettingsCatalog', () => {
  it('finds the OpenUI editor by prompt label, layout shortcut and language marker', async () => {
    await ensureFeatureTranslations('settings');
    const catalog = getAvailableSettingsSearchCatalog(DEFAULT_APP_SETTINGS);
    for (const query of ['OpenUI 提示词', 'OpenUI Prompt', '可视化排版', 'Visual layout', 'openui-lang']) {
      expect(searchSettingsCatalog(query, getTranslator('zh'), catalog)[0]).toMatchObject({
        id: 'models-live-artifacts',
        label: 'OpenUI 提示词',
        tab: 'liveUi',
      });
    }
  });

  it('finds Gemini keys and the new-chat default using the names people see', async () => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('zh');
    const catalog = getAvailableSettingsSearchCatalog({ ...DEFAULT_APP_SETTINGS, useCustomApiConfig: true });

    expect(searchSettingsCatalog('Gemini API 密钥', t, catalog)[0]?.id).toBe('api-key');
    const liveResults = searchSettingsCatalog('Live API', t, catalog).map((result) => result.id);
    expect(liveResults[0]).toBe('api-live-key');
    expect(liveResults).not.toContain('data-files-strategy');
    expect(searchSettingsCatalog('Embedding', t, catalog)[0]?.id).toBe('api-embedding-key');
    expect(searchSettingsCatalog('默认模型', t, catalog)[0]?.id).toBe('models-primary');
    expect(searchSettingsCatalog('自动命名对话', t, catalog).map(({ id }) => id)).toEqual(['models-auto-title']);
  });

  it('finds the translation section and its individual language and model controls', async () => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('zh');
    const catalog = getAvailableSettingsSearchCatalog(DEFAULT_APP_SETTINGS);
    for (const [label, id] of [
      ['翻译设置', 'models-translation'],
      ['输入框翻译语言', 'models-translation-input-language'],
      ['输入框翻译模型', 'models-translation-input-model'],
      ['推理内容翻译语言', 'models-translation-thought-language'],
      ['推理内容翻译模型', 'models-translation-thought-model'],
    ]) {
      expect(searchSettingsCatalog(label, t, catalog)[0]).toMatchObject({ id, tab: 'translation' });
    }
  });

  it('shows distinct native and third-party model catalogs for a general catalog search', async () => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('zh');
    const results = searchSettingsCatalog('模型目录', t, getAvailableSettingsSearchCatalog(DEFAULT_APP_SETTINGS));

    expect(results.slice(0, 2)).toMatchObject([
      { id: 'gemini-models', tab: 'geminiModels', label: 'Google 原生模型' },
      { id: 'providers-models', tab: 'providers', label: '第三方模型', targetId: 'providers-add' },
    ]);
    expect(searchSettingsCatalog('清空日志', t)[0]?.id).toBe('data-clear-logs');
  });

  it('points a hidden key field to the setting that reveals it', async () => {
    await ensureFeatureTranslations('settings');
    const catalog = getAvailableSettingsSearchCatalog({ ...DEFAULT_APP_SETTINGS, useCustomApiConfig: false });
    const result = searchSettingsCatalog('Live API', getTranslator('zh'), catalog)[0];

    expect(result).toMatchObject({
      id: 'api-live-key',
      targetId: 'api-custom-settings',
      description: '启用「使用自定义 API 设置」后可编辑密钥。',
    });
  });

  it.each([
    ['模型目录', 'providers-models'],
    ['API 地址', 'providers-api-address'],
    ['测试连通性', 'providers-connection-test'],
    ['配置端点与自定义请求头', 'providers-endpoint-headers'],
  ])('finds %s and offers the creation action for an empty provider setup', async (label, settingId) => {
    await ensureFeatureTranslations('settings');
    const t = getTranslator('zh');
    const findProviderSetting = (connections: ReturnType<typeof createThirdPartyConnection>[]) =>
      searchSettingsCatalog(
        label,
        t,
        getAvailableSettingsSearchCatalog({ ...DEFAULT_APP_SETTINGS, thirdPartyApi: { connections } }),
      ).find(({ id }) => id === settingId);

    expect(findProviderSetting([])).toMatchObject({ tab: 'providers', targetId: 'providers-add' });
    expect(findProviderSetting([createThirdPartyConnection()])).toMatchObject({ tab: 'providers' });
    expect(findProviderSetting([createThirdPartyConnection()])?.targetId).toBeUndefined();
  });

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
