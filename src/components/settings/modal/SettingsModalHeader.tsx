import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { ArrowLeft, X } from 'lucide-react';
import { MODAL_CLOSE_BUTTON_CLASS, SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';
import type { SettingsTab } from '@/stores/settingsUiStore';
import { SettingsSaveStatus } from './SettingsSaveStatus';

interface SettingsModalHeaderProps {
  isCompact: boolean;
  activeTab: SettingsTab;
  activeTabLabelKey?: string;
  isSearching: boolean;
  modifiedOnly: boolean;
  searchResultsCount: number;
  onClose: () => void;
  onBack?: () => void;
}

export const SettingsModalHeader: React.FC<SettingsModalHeaderProps> = ({
  isCompact,
  activeTab,
  activeTabLabelKey,
  isSearching,
  modifiedOnly,
  searchResultsCount,
  onClose,
  onBack,
}) => {
  const { t } = useI18n();

  return (
    <header className="flex w-full shrink-0 items-center border-b border-[var(--theme-border-secondary)]/40 bg-[var(--theme-bg-primary)] px-4 py-2.5 sm:px-6 md:h-16 md:px-7">
      <div
        className={`mx-auto flex w-full flex-wrap items-center justify-between gap-3 md:flex-nowrap ${activeTab === 'providers' && !isSearching ? '' : 'max-w-3xl'}`}
      >
        {onBack && !isSearching && (
          <button
            type="button"
            data-settings-control="back"
            className={`${MODAL_CLOSE_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS}`}
            aria-label={t('back')}
            onClick={onBack}
          >
            <ArrowLeft size={19} aria-hidden />
          </button>
        )}
        <h2 className="min-w-0 flex-1 text-base font-semibold text-[var(--theme-text-primary)] md:text-xl wrap-anywhere">
          {modifiedOnly
            ? t('settingsModifiedTitle')
            : isSearching
              ? t('settingsSearchResultsTitle')
              : activeTabLabelKey
                ? t(activeTabLabelKey)
                : ''}
        </h2>
        {isSearching && (
          <span
            data-settings-search-count
            role="status"
            className="ml-auto shrink-0 text-xs text-[var(--theme-text-secondary)]"
          >
            {interpolate(t('settingsSearchResultsCount'), { count: searchResultsCount })}
          </span>
        )}
        {(!isSearching || (modifiedOnly && (!isCompact || activeTab !== 'general'))) && (
          <SettingsSaveStatus compact={isCompact} />
        )}
        {!isCompact && (
          <button
            type="button"
            data-settings-control="close"
            onClick={onClose}
            className={`${MODAL_CLOSE_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS}`}
            aria-label={t('close')}
          >
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
};
