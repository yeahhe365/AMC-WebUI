import React, { useCallback, useId, useMemo, useState } from 'react';
import { Search, MoreHorizontal } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SHORTCUT_REGISTRY, DEFAULT_SHORTCUTS, type ShortcutDefinition } from '@/constants/shortcuts';
import { SETTINGS_SECTION_CARD_CLASS, SETTINGS_SEARCH_INPUT_CLASS } from '@/constants/designTokens';
import { FOCUS_VISIBLE_RING_BASE_CLASS } from '@/constants/focusClasses';
import { type AppSettings, type ModelOption } from '@/types';
import { formatShortcut, getShortcutBinding } from '@/utils/platform/keyboardShortcuts';
import { ShortcutRecorder } from './shortcuts/ShortcutRecorder';
import { TabCycleModelsCard } from './TabCycleModelsCard';
import { Select } from '@/components/shared/Select';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { Toggle } from '@/components/shared/Toggle';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/shared/DropdownMenu';

interface ShortcutsSectionProps {
  currentSettings?: AppSettings;
  availableModels?: ModelOption[];
  onUpdateSettings?: (settings: Partial<AppSettings>) => void;
}

type CategoryFilter = 'all' | 'general' | 'input' | 'global';

const findShortcutConflict = (
  shortcut: ShortcutDefinition,
  key: string,
  settings: AppSettings,
  disabledIds: ReadonlySet<string>,
) =>
  key
    ? SHORTCUT_REGISTRY.find(
        (item) =>
          item.id !== shortcut.id &&
          !disabledIds.has(item.id) &&
          (shortcut.category === 'general' || item.category === 'general' || shortcut.context === item.context) &&
          getShortcutBinding(item.id, settings) === key,
      )
    : undefined;

export const ShortcutsSection: React.FC<ShortcutsSectionProps> = ({
  currentSettings,
  availableModels = [],
  onUpdateSettings,
}) => {
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [rejectedBindings, setRejectedBindings] = useState<Record<string, string>>({});
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const conflictIdPrefix = useId();

  const updateRejectedBindings = useCallback((ids: string[], rejected: Record<string, string> = {}) => {
    setRejectedBindings((previous) => {
      const next = { ...previous };
      for (const id of ids) delete next[id];
      return { ...next, ...rejected };
    });
  }, []);

  const handleShortcutChange = useCallback(
    (item: ShortcutDefinition, newKey: string) => {
      if (!currentSettings || !onUpdateSettings) return;
      const { id } = item;
      if (findShortcutConflict(item, newKey, currentSettings, new Set(currentSettings.disabledShortcutIds))) {
        updateRejectedBindings([id], { [id]: newKey });
        return;
      }
      updateRejectedBindings([id]);
      const updatedShortcuts = { ...currentSettings.customShortcuts };
      if (newKey === DEFAULT_SHORTCUTS[id]) {
        delete updatedShortcuts[id];
      } else {
        updatedShortcuts[id] = newKey;
      }
      const updates: Partial<AppSettings> = { customShortcuts: updatedShortcuts };
      if (currentSettings.disabledShortcutIds?.includes(id)) {
        updates.disabledShortcutIds = currentSettings.disabledShortcutIds.filter((disabledId) => disabledId !== id);
      }
      onUpdateSettings(updates);
    },
    [currentSettings, onUpdateSettings, updateRejectedBindings],
  );

  const handleResetAll = useCallback(() => {
    if (!currentSettings || !onUpdateSettings) return;
    setRejectedBindings({});
    onUpdateSettings({ customShortcuts: {}, disabledShortcutIds: [] });
  }, [currentSettings, onUpdateSettings]);

  // Build filtered list — search by label or shortcut display, plus category
  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return SHORTCUT_REGISTRY.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (!query) return true;
      const label = t(item.labelKey);
      const display = formatShortcut(getShortcutBinding(item.id, currentSettings)).join(' ').toLowerCase();
      return label.toLowerCase().includes(query) || display.includes(query);
    });
  }, [activeCategory, searchQuery, currentSettings, t]);

  // Keep TabCycleModelsCard visible only when its shortcut is visible
  const showTabCycleCard = filteredItems.some((item) => item.id === 'input.cycleModels');

  const handleToggleShortcuts = (items: ShortcutDefinition[], enabled: boolean) => {
    if (!currentSettings || !onUpdateSettings) return;
    const disabled = new Set(currentSettings.disabledShortcutIds);
    const previousDisabledCount = disabled.size;
    const bindings = { ...currentSettings.customShortcuts };
    const candidateSettings = { ...currentSettings, customShortcuts: bindings };
    const updates: Partial<AppSettings> = {};
    const rejected: Record<string, string> = {};
    for (const item of items) {
      const { id } = item;
      if (enabled) {
        // Earlier versions stored disabled shortcuts as empty bindings.
        const restoresLegacyBinding = bindings[id] === '' && Boolean(DEFAULT_SHORTCUTS[id]);
        if (!disabled.has(id) && !restoresLegacyBinding) continue;
        const key = restoresLegacyBinding ? DEFAULT_SHORTCUTS[id] : getShortcutBinding(id, candidateSettings);
        if (findShortcutConflict(item, key, candidateSettings, disabled)) {
          rejected[id] = key;
          continue;
        }
        disabled.delete(id);
        if (restoresLegacyBinding) {
          delete bindings[id];
          updates.customShortcuts = bindings;
        }
      } else if (getShortcutBinding(id, currentSettings)) {
        disabled.add(id);
      }
    }
    updateRejectedBindings(
      items.map(({ id }) => id),
      rejected,
    );
    if (disabled.size !== previousDisabledCount) updates.disabledShortcutIds = [...disabled];
    if (updates.customShortcuts || updates.disabledShortcutIds) onUpdateSettings(updates);
  };

  if (!currentSettings || !onUpdateSettings) {
    return <div className="p-4 text-center text-[var(--theme-text-secondary)]">{t('shortcutsUnavailable')}</div>;
  }

  const disabledIds = new Set(currentSettings.disabledShortcutIds);

  return (
    <div className="@container/shortcuts space-y-3">
      <div className={`${SETTINGS_SECTION_CARD_CLASS} flex flex-wrap items-center gap-2 p-3`}>
        <div className="relative min-w-[min(100%,10rem)] flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-tertiary)]"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={t('shortcutsSearchPlaceholder')}
            aria-label={t('shortcutsSearchPlaceholder')}
            autoComplete="off"
            spellCheck={false}
            className={SETTINGS_SEARCH_INPUT_CLASS}
          />
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-1">
          <Select
            label={t('settingsShortcutCategory')}
            hideLabel
            value={activeCategory}
            onChange={(event) => setActiveCategory(event.target.value as CategoryFilter)}
            size="compact"
            triggerClassName="h-10"
            wrapperClassName="relative w-28 @min-[32rem]/shortcuts:w-40"
            dropdownClassName="max-h-[320px]"
          >
            <option value="all">{t('shortcutsFilterAll')}</option>
            <option value="general">{t('shortcutsGeneralTitle')}</option>
            <option value="input">{t('shortcutsChatInputTitle')}</option>
            <option value="global">{t('shortcutsGlobalTitle')}</option>
          </Select>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={`inline-flex h-10 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] data-[state=open]:bg-[var(--theme-bg-tertiary)] data-[state=open]:text-[var(--theme-text-primary)] ${FOCUS_VISIBLE_RING_BASE_CLASS}`}
                aria-label={t('shortcutsMoreActionsAria')}
              >
                <MoreHorizontal size={16} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40 py-1.5 shadow-premium">
              <DropdownMenuItem
                onClick={() => handleToggleShortcuts(filteredItems, true)}
                className="w-full px-3 py-2 text-sm text-[var(--theme-text-primary)] cursor-pointer"
              >
                {t('shortcutsEnableAllVisible')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleToggleShortcuts(filteredItems, false)}
                className="w-full px-3 py-2 text-sm text-[var(--theme-text-primary)] cursor-pointer"
              >
                {t('shortcutsDisableAllVisible')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setIsResetConfirmOpen(true)}
                variant="danger"
                className="w-full px-3 py-2 text-sm cursor-pointer"
              >
                {t('shortcutsResetAllDefaults')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className={`${SETTINGS_SECTION_CARD_CLASS} p-0 overflow-hidden`}>
        {filteredItems.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--theme-text-secondary)]">{t('shortcutsEmpty')}</div>
        ) : (
          <div className="divide-y divide-[var(--theme-border-secondary)]/40">
            {filteredItems.map((item) => {
              const binding = getShortcutBinding(item.id, currentSettings);
              const isPaused = disabledIds.has(item.id);
              const keyToCheck = rejectedBindings[item.id] || (isPaused ? '' : binding);
              const conflict = findShortcutConflict(item, keyToCheck, currentSettings, disabledIds);
              const conflictId = conflict ? `${conflictIdPrefix}-${item.id}` : undefined;
              return (
                <React.Fragment key={item.id}>
                  <div
                    data-settings-item={`shortcut-${item.id}`}
                    className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-4 py-2.5 @min-[32rem]/shortcuts:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_auto] `}
                  >
                    <div className="min-w-0 text-sm font-medium wrap-anywhere text-[var(--theme-text-primary)]">
                      {t(item.labelKey)}
                    </div>
                    <div className="col-span-2 row-start-2 min-w-0 @min-[32rem]/shortcuts:col-span-1 @min-[32rem]/shortcuts:col-start-2 @min-[32rem]/shortcuts:row-start-1">
                      <ShortcutRecorder
                        value={binding}
                        isPaused={isPaused}
                        defaultValue={item.defaultKey}
                        descriptionId={conflictId}
                        onChange={(shortcut) => handleShortcutChange(item, shortcut)}
                      />
                    </div>
                    <div className="col-start-2 row-start-1 flex justify-end @min-[32rem]/shortcuts:col-start-3">
                      <Toggle
                        checked={Boolean(binding) && !isPaused}
                        disabled={!binding && !item.defaultKey}
                        onChange={(enabled) => handleToggleShortcuts([item], enabled)}
                        ariaLabel={t(item.labelKey)}
                      />
                    </div>
                    {conflict && (
                      <p
                        id={conflictId}
                        role="alert"
                        className="col-span-full mt-1 text-xs text-[var(--theme-text-danger)]"
                      >
                        {t('shortcutsBindingConflict', {
                          key: formatShortcut(keyToCheck).join(' + '),
                          action: t(conflict.labelKey),
                        })}
                      </p>
                    )}
                  </div>
                  {item.id === 'input.cycleModels' && showTabCycleCard && (
                    <div
                      className="px-4 pb-3 pt-1 bg-[var(--theme-bg-tertiary)]/10"
                      data-settings-item="shortcuts-cycle-models"
                    >
                      <TabCycleModelsCard
                        availableModels={availableModels}
                        configuredIds={currentSettings.tabModelCycleIds}
                        onChange={(tabModelCycleIds) => onUpdateSettings({ tabModelCycleIds })}
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={() => {
          setIsResetConfirmOpen(false);
          handleResetAll();
        }}
        title={t('shortcutsResetAllDefaultsConfirmTitle')}
        message={t('shortcutsResetAllDefaultsConfirmMessage')}
        confirmLabel={t('shortcutsResetAllDefaultsConfirmTitle')}
        cancelLabel={t('cancel')}
        isDanger
      />
    </div>
  );
};
