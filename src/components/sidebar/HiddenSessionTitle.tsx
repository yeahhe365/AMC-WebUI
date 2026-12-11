import { useI18n } from '@/contexts/I18nContext';

export const HiddenSessionTitle = () => {
  const { t } = useI18n();

  return (
    <>
      <span className="sr-only">{t('historyHiddenChatTitle')}</span>
      <span
        aria-hidden="true"
        className="max-w-full truncate tracking-wide text-[var(--theme-text-secondary)] blur-[3px] select-none"
      >
        ••••• •••• ••••••
      </span>
    </>
  );
};
