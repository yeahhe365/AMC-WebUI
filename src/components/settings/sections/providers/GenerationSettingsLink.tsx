import { SlidersHorizontal, ArrowUpRight } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useSettingsUiStore } from '@/stores/settingsUiStore';

export function GenerationSettingsLink({ hint }: { hint: string }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => useSettingsUiStore.getState().setActiveTab('models')}
      aria-label={t('settingsTabModels')}
      className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-left text-xs text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
    >
      <SlidersHorizontal size={15} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 leading-relaxed wrap-anywhere">{hint}</span>
      <span className="flex max-w-1/2 items-center gap-1 font-medium text-[var(--theme-text-link)] wrap-anywhere">
        {t('settingsTabModels')}
        <ArrowUpRight size={14} className="shrink-0" aria-hidden="true" />
      </span>
    </button>
  );
}
