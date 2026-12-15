import { Check, CircleAlert, LoaderCircle } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useSettingsStore } from '@/stores/settingsStore';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';

export function SettingsSaveStatus({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const status = useSettingsStore((state) => state.saveStatus);
  const retry = useSettingsStore((state) => state.retrySave);

  if (status === 'error') {
    return (
      <div
        data-settings-autosave-status={status}
        className={`flex items-center gap-2 text-xs text-[var(--theme-text-danger)] ${compact ? 'order-last basis-full justify-between rounded-lg bg-[var(--theme-bg-danger)]/10 px-2.5' : 'shrink-0'}`}
      >
        <span role="alert" className="flex items-center gap-1">
          <CircleAlert size={15} className="shrink-0" aria-hidden="true" />
          <span className="wrap-anywhere">{t('settingsSaveFailed')}</span>
        </span>
        <button
          type="button"
          onClick={retry}
          className={`${SETTINGS_TOUCH_ICON_TARGET_CLASS} max-w-1/2 justify-center rounded-md px-1.5 py-1 font-medium underline underline-offset-4 wrap-anywhere hover:bg-[var(--theme-bg-danger)]/10 focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]`}
        >
          {t('settingsRetrySave')}
        </button>
      </div>
    );
  }

  const label =
    status === 'saving' ? t('settingsSaving') : status === 'saved' ? t('settingsAutoSaved') : t('settingsAutoSave');
  return (
    <span
      data-settings-autosave-status={status}
      aria-live="polite"
      aria-atomic="true"
      title={label}
      className={`flex shrink-0 items-center justify-center gap-1 text-xs text-[var(--theme-text-secondary)] group-has-[[data-settings-draft]]/settings:hidden ${compact ? 'w-5 min-[480px]:w-auto' : ''}`}
    >
      {status === 'saving' && <LoaderCircle size={15} aria-hidden="true" className="motion-safe:animate-spin" />}
      {status === 'saved' && <Check size={16} aria-hidden="true" className="text-[var(--theme-text-success)]" />}
      <span className={compact ? 'sr-only min-[480px]:not-sr-only' : undefined}>{label}</span>
    </span>
  );
}
