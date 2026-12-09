import React from 'react';
import { Check, Pin } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { type ModelOption } from '@/types';
import {
  getModelProviderSectionLabelKey,
  getSettingsModelOptionId,
  type ModelCatalogEntry,
  type ModelCatalogSection,
} from '@/utils/model/modelCatalog';
import surface from './ModelPickerSurface.module.css';

type ModelCatalogListVariant = 'picker' | 'compact-picker' | 'settings';

interface ModelCatalogListProps {
  sections: ModelCatalogSection[];
  variant: ModelCatalogListVariant;
  optionIdPrefix?: string;
  /** Injected so both call sites keep their own icon dependency (shared/ModelIcon). */
  renderModelIcon: (model: ModelOption) => React.ReactNode;
  /** Selection predicate: plain id match in the picker, id+apiMode match in settings. */
  isEntrySelected: (entry: ModelCatalogEntry) => boolean;
  /**
   * Settings-variant badge text for the selected model. Callers in a scoped
   * surface should pass the scope name (e.g. "New chat default") — the default
   * ("Active") would be misleading when the selection is not the in-use model.
   */
  activeBadgeLabel?: string;
  /** Keyboard highlight while focus stays on the search field. */
  activeEntry?: ModelCatalogEntry;
  /** Row shown in the compact picker's details panel. */
  previewEntry?: ModelCatalogEntry;
  /** Click behavior for an available entry; unavailable entries stay inert. */
  onSelectEntry: (entry: ModelCatalogEntry) => void;
  /** Optional hover callback for showing detailed model specifications card. */
  onHoverEntry?: (entry: ModelCatalogEntry | null) => void;
}

/**
 * Shared model-catalog rendering extracted from ModelPicker and the settings
 * ModelListView: catalog sections → provider header (+ unavailable / missing
 * key suffixes) → entry buttons (icon / name / missing-key badge / id /
 * selected state). The chat picker uses single-line rows for unambiguous names.
 */
export const ModelCatalogList: React.FC<ModelCatalogListProps> = ({
  sections,
  variant,
  optionIdPrefix = 'model-picker-option',
  renderModelIcon,
  isEntrySelected,
  activeBadgeLabel,
  activeEntry,
  previewEntry,
  onSelectEntry,
  onHoverEntry,
}) => {
  const { t } = useI18n();
  const isPicker = variant !== 'settings';
  const isCompact = variant === 'compact-picker';

  // Muted text color differs per surface: tertiary in the picker dropdown,
  // secondary in the settings list — same tokens as the original components.
  const mutedTextClass = isPicker ? 'text-[var(--theme-text-tertiary)]' : 'text-[var(--theme-text-secondary)]';
  // Option keys must stay scoped per surface: the picker falls back to
  // `gemini`, the settings list to `gemini-native`, matching the DOM ids /
  // testids rendered before this extraction.
  const optionKeyFallbackProviderId = isPicker ? 'gemini' : 'gemini-native';

  return (
    <>
      {sections.map((section) => {
        const label = section.labelKey
          ? t(section.labelKey)
          : section.providerKey && (section.label ?? t(getModelProviderSectionLabelKey(section.providerKey)));
        const nameCounts = new Map<string, number>();
        if (isCompact) {
          section.entries.forEach(({ name }) => nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1));
        }

        return (
          <div
            key={section.key}
            className={isCompact ? 'space-y-0.5' : 'space-y-1'}
            data-provider-section={section.providerKey}
            role={(isCompact || !isPicker) && label ? 'group' : undefined}
            aria-label={isCompact || !isPicker ? label : undefined}
          >
            {label && (
              <div
                className={`pt-1 pb-1 font-semibold ${isCompact ? 'px-2.5 text-[11px] leading-4' : 'px-2 text-xs uppercase tracking-[0.08em]'} ${mutedTextClass}`}
              >
                {label}
                {section.unavailable ? ` · ${t('thirdPartyConnectionUnavailable')}` : ''}
                {section.missingApiKey ? ` · ${t('thirdPartyApiKeyMissing')}` : ''}
              </div>
            )}
            {section.unavailable && (
              <p className={`px-2 pb-1 text-xs ${mutedTextClass}`}>{t('thirdPartyConnectionUnavailableHint')}</p>
            )}
            {section.entries.map((entry) => {
              const isSelected = isEntrySelected(entry);
              const isActive = activeEntry === entry;
              const optionKey = `${entry.model.providerId ?? optionKeyFallbackProviderId}:${entry.id}`;
              const isUnavailable = Boolean(entry.model.unavailable);

              if (isPicker) {
                return (
                  <button
                    key={optionKey}
                    id={`${optionIdPrefix}-${optionKey}`}
                    role="option"
                    type="button"
                    aria-selected={isSelected}
                    aria-disabled={isUnavailable}
                    data-previewed={isCompact && previewEntry === entry ? true : undefined}
                    disabled={isUnavailable}
                    tabIndex={isCompact ? -1 : undefined}
                    title={isCompact ? `${entry.name} · ${entry.id}` : undefined}
                    onClick={() => onSelectEntry(entry)}
                    onMouseEnter={() => onHoverEntry?.(entry)}
                    onMouseLeave={() => onHoverEntry?.(null)}
                    onPointerEnter={() => onHoverEntry?.(entry)}
                    onFocus={() => onHoverEntry?.(entry)}
                    onBlur={() => onHoverEntry?.(null)}
                    className={`group w-full text-left text-sm flex justify-between transition-colors outline-none ${
                      isCompact
                        ? `${surface.option} min-h-9 items-center rounded-lg px-2.5 py-1.5 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[var(--theme-border-focus)] [@media(pointer:coarse)]:min-h-11`
                        : `items-start rounded-xl border px-3 py-2.5 ${
                            isUnavailable
                              ? 'opacity-50 cursor-not-allowed border-transparent'
                              : `cursor-pointer ${
                                  isSelected
                                    ? 'bg-[var(--theme-bg-tertiary)]/60 border-[var(--theme-border-secondary)]'
                                    : 'bg-transparent border-transparent hover:bg-[var(--theme-bg-tertiary)] hover:border-[var(--theme-border-secondary)]'
                                } ${isActive && !isSelected ? 'bg-[var(--theme-bg-tertiary)] border-[var(--theme-border-secondary)]' : ''}`
                          }`
                    }`}
                  >
                    <div
                      className={`flex gap-2.5 min-w-0 flex-grow overflow-hidden ${isCompact ? 'items-center' : 'items-start'}`}
                    >
                      <div className={`flex-shrink-0 ${isCompact ? '' : 'mt-0.5'}`}>{renderModelIcon(entry.model)}</div>
                      <div className="min-w-0 flex-grow">
                        <div className={`flex items-center gap-x-2 ${isCompact ? 'min-w-0' : 'flex-wrap'}`}>
                          <span
                            className={`truncate ${isSelected ? 'text-[var(--theme-text-link)] font-semibold' : 'text-[var(--theme-text-primary)]'}`}
                            title={isCompact ? undefined : entry.name}
                          >
                            {entry.name}
                          </span>
                          {entry.model.isPinned && (
                            <Pin
                              size={11}
                              className={`shrink-0 ${isCompact ? 'text-[var(--theme-text-tertiary)]' : 'text-[var(--theme-border-focus)] fill-current'}`}
                              data-testid="model-pinned-icon"
                            />
                          )}
                          {!isCompact && entry.model.missingApiKey && (
                            <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--theme-bg-warning)] text-[var(--theme-text-warning)]">
                              {t('thirdPartyApiKeyMissing')}
                            </span>
                          )}
                        </div>
                        {(!isCompact || (nameCounts.get(entry.name) ?? 0) > 1) && (
                          <div className="mt-0.5 truncate font-mono text-xs text-[var(--theme-text-tertiary)]">
                            {entry.id}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={`flex items-center gap-1 flex-shrink-0 ${isCompact ? 'pl-1' : 'pl-3 pt-0.5'}`}>
                      {isSelected && (
                        <Check size={14} className="text-[var(--theme-text-link)]" strokeWidth={isCompact ? 2 : 1.5} />
                      )}
                    </div>
                  </button>
                );
              }

              return (
                <button
                  type="button"
                  key={getSettingsModelOptionId(optionIdPrefix, entry)}
                  id={getSettingsModelOptionId(optionIdPrefix, entry)}
                  data-testid={`settings-model-option-${optionKey}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={isUnavailable}
                  disabled={isUnavailable}
                  tabIndex={-1}
                  onPointerDown={(event) => {
                    event.preventDefault();
                  }}
                  onClick={() => {
                    if (isUnavailable) {
                      return;
                    }
                    onSelectEntry(entry);
                  }}
                  className={`w-full flex items-start gap-2.5 px-2.5 py-2 text-sm rounded-lg border transition-colors text-left ${
                    isUnavailable
                      ? 'opacity-50 cursor-not-allowed border-transparent text-[var(--theme-text-secondary)]'
                      : isSelected
                        ? 'bg-[var(--theme-bg-accent)]/10 border-[var(--theme-border-focus)] text-[var(--theme-text-primary)]'
                        : 'border-transparent text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)]/50 hover:border-[var(--theme-border-secondary)] hover:text-[var(--theme-text-primary)]'
                  } ${isActive ? 'ring-2 ring-inset ring-[var(--theme-border-focus)]' : ''}`}
                >
                  <div
                    className={`flex-shrink-0 mt-0.5 ${isSelected ? 'text-[var(--theme-text-link)]' : 'opacity-70'}`}
                  >
                    {renderModelIcon(entry.model)}
                  </div>
                  <div className="flex-grow min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-medium truncate ${isSelected ? 'text-[var(--theme-text-link)]' : ''}`}>
                        {entry.name}
                      </span>
                      {entry.model.isPinned && (
                        <Pin
                          size={11}
                          className="text-[var(--theme-border-focus)] fill-current shrink-0"
                          data-testid="model-pinned-icon"
                        />
                      )}
                      {entry.model.missingApiKey && (
                        <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--theme-bg-warning)] text-[var(--theme-text-warning)]">
                          {t('thirdPartyApiKeyMissing')}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--theme-text-secondary)] font-mono truncate opacity-70">
                      {entry.id}
                    </div>
                  </div>

                  {isSelected && (
                    <div className="flex max-w-[40%] shrink-0 items-center gap-1 rounded-lg bg-[var(--theme-bg-accent)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--theme-text-accent)]">
                      <Check size={11} strokeWidth={2.5} className="shrink-0" />
                      <span>{activeBadgeLabel ?? t('settingsActiveModel')}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </>
  );
};
