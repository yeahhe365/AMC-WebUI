import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { X } from 'lucide-react';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';
import type { SettingsTab } from '@/stores/settingsUiStore';
import type { AppSettings } from '@/types';

interface SettingsModalHeaderProps {
  activeTab: SettingsTab;
  activeTabLabelKey?: string;
  isSearching: boolean;
  searchResultsCount: number;
  onClose: () => void;
  liveSettings?: AppSettings;
}

export const SettingsModalHeader: React.FC<SettingsModalHeaderProps> = ({
  activeTab,
  activeTabLabelKey,
  isSearching,
  searchResultsCount,
  onClose,
  liveSettings,
}) => {
  const { t } = useI18n();
  const [isAutoSaved, setIsAutoSaved] = useState(false);
  const previousSettingsRef = useRef<AppSettings | undefined>(undefined);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (liveSettings === undefined) return;
    if (previousSettingsRef.current === undefined) {
      previousSettingsRef.current = liveSettings;
      return;
    }
    if (previousSettingsRef.current !== liveSettings) {
      previousSettingsRef.current = liveSettings;
      setIsAutoSaved(false);
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setIsAutoSaved(true), 600);
    }
  }, [liveSettings]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return (
    <header
      className={`${isSearching ? 'flex' : 'hidden md:flex'} w-full shrink-0 items-center border-b border-[var(--theme-border-secondary)]/40 bg-[var(--theme-bg-primary)] px-4 py-2.5 sm:px-6 md:h-16 md:px-7`}
    >
      <div
        className={`mx-auto flex w-full items-center justify-between gap-3 ${activeTab === 'providers' && !isSearching ? '' : 'max-w-3xl'}`}
      >
        <h2 className="min-w-0 text-base font-semibold text-[var(--theme-text-primary)] md:text-xl">
          {isSearching ? t('settingsSearchResultsTitle') : activeTabLabelKey ? t(activeTabLabelKey) : ''}
        </h2>
        {isSearching ? (
          <span
            data-settings-search-count
            role="status"
            className="ml-auto shrink-0 text-xs text-[var(--theme-text-secondary)]"
          >
            {interpolate(t('settingsSearchResultsCount'), { count: searchResultsCount })}
          </span>
        ) : (
          liveSettings !== undefined && (
            <span
              data-settings-autosave-status
              role="status"
              aria-live="polite"
              className={`ml-auto shrink-0 text-xs transition-opacity ${
                isAutoSaved
                  ? 'text-[var(--theme-text-secondary)] opacity-100'
                  : 'text-[var(--theme-text-tertiary)] opacity-60'
              }`}
            >
              {isAutoSaved ? t('settingsAutoSaved') : t('settingsAutoSave')}
            </span>
          )
        )}
        <button
          type="button"
          onClick={onClose}
          className={`${MODAL_CLOSE_BUTTON_CLASS} hidden md:inline-flex`}
          aria-label={t('close')}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
};
