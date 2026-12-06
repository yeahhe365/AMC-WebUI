import { translations } from '@/i18n/coreTranslations';
import { SETTINGS_SEARCH_CATALOG, type SettingsSearchEntry } from '@/constants/settingsSearchCatalog';
import { SETTINGS_TAB_LABEL_KEYS } from '@/constants/settingsTabs';
import type { AppSettings } from '@/types';
import { getGenerationSettingsVisibility } from '@/utils/model/generationSettingsVisibility';
import { resolveChatApiRoute } from '@/utils/chat/chatApiRoute';

export const getAvailableSettingsSearchCatalog = (settings: AppSettings): SettingsSearchEntry[] => {
  const isThirdParty = resolveChatApiRoute(settings, settings).apiMode === 'third-party';
  const visibility = getGenerationSettingsVisibility(settings.modelId, isThirdParty, settings.mediaResolution);

  return SETTINGS_SEARCH_CATALOG.filter(({ tab, id }) => {
    if (tab !== 'models' || id === 'models-primary') return true;
    if (id === 'models-tts-voice' || id === 'models-live-artifacts' || id === 'selectionAskModel') return !isThirdParty;
    if (!visibility.showGeneration) return false;

    switch (id) {
      case 'models-media-resolution':
        return visibility.showMediaResolution;
      case 'models-raw-mode':
        return visibility.showRawMode;
      case 'models-hide-thinking':
      case 'models-always-keep-thinking':
        return visibility.showThinkingContext;
      case 'models-presence-penalty':
      case 'models-frequency-penalty':
        return isThirdParty;
      default:
        return true;
    }
  });
};

const normalizeQuery = (value: string): string => value.trim().toLowerCase().replace(/\s+/g, ' ');

const normalizeTerms = (rawQuery: string): string[] =>
  Array.from(new Set(normalizeQuery(rawQuery).split(' ').filter(Boolean)));

const collectTextsForKey = (key: string, resolveText: (key: string) => string): string[] => {
  const texts = new Set<string>();
  const live = resolveText(key);
  if (live && live !== key) {
    texts.add(live);
  }

  const entry = translations[key];
  if (entry) {
    if (entry.en) texts.add(entry.en);
    if (entry.zh) texts.add(entry.zh);
  }

  return Array.from(texts);
};

const matchesAllTerms = (haystack: string, terms: string[]): boolean => terms.every((term) => haystack.includes(term));

/**
 * Prefer exact titles, then title prefixes, then other title matches. Internal
 * IDs and descriptive text can still surface an entry for a broader query.
 */
const entryMatchTier = (
  entry: SettingsSearchEntry,
  terms: string[],
  resolveText: (key: string) => string,
): number | null => {
  const titles = collectTextsForKey(entry.labelKey, resolveText).map(normalizeQuery);
  const phrase = terms.join(' ');
  if (titles.includes(phrase)) return 0;
  if (titles.some((title) => title.startsWith(phrase))) return 1;
  if (titles.some((title) => matchesAllTerms(title, terms))) return 2;

  const contextParts = [
    ...titles,
    entry.id.replace(/[-_]/g, ' '),
    ...(entry.descriptionKey ? collectTextsForKey(entry.descriptionKey, resolveText) : []),
    ...(entry.groupKey ? collectTextsForKey(entry.groupKey, resolveText) : []),
  ];
  return matchesAllTerms(normalizeQuery(contextParts.join(' ')), terms) ? 3 : null;
};

export interface SettingsSearchResult extends SettingsSearchEntry {
  label: string;
  /** Localized name of the target tab. */
  tabLabel: string;
  groupLabel?: string;
  description?: string;
}

/**
 * Filter the settings search catalog by a free-text query.
 * Matches against current-language and bilingual label/description text.
 * Multi-word queries require every term to match (in any field, any order);
 * label matches rank before description/group-only matches.
 */
export const searchSettingsCatalog = (
  rawQuery: string,
  resolveText: (key: string) => string,
  catalog: SettingsSearchEntry[] = SETTINGS_SEARCH_CATALOG,
): SettingsSearchResult[] => {
  const terms = normalizeTerms(rawQuery);
  if (terms.length === 0) {
    return [];
  }

  return catalog
    .map((entry) => ({ entry, tier: entryMatchTier(entry, terms, resolveText) }))
    .filter((match): match is { entry: SettingsSearchEntry; tier: number } => match.tier !== null)
    .sort((matchA, matchB) => matchA.tier - matchB.tier)
    .map(({ entry }) => ({
      ...entry,
      label: resolveText(entry.labelKey),
      tabLabel: resolveText(SETTINGS_TAB_LABEL_KEYS[entry.tab]),
      groupLabel: entry.groupKey ? resolveText(entry.groupKey) : undefined,
      description: entry.descriptionKey ? resolveText(entry.descriptionKey) : undefined,
    }));
};
