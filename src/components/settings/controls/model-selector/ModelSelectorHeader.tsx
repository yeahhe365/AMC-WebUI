import React from 'react';
import { Pencil } from 'lucide-react';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { useI18n } from '@/contexts/I18nContext';

interface ModelSelectorHeaderProps {
  isEditingList: boolean;
  setIsEditingList: (value: boolean) => void;
}

export const ModelSelectorHeader: React.FC<ModelSelectorHeaderProps> = ({ isEditingList, setIsEditingList }) => {
  const { t } = useI18n();

  return (
    <div className="flex min-h-11 items-center justify-between gap-2">
      <h3 className="min-w-0 text-sm font-medium text-[var(--theme-text-secondary)] wrap-anywhere">
        {t(isEditingList ? 'settingsManageModelsTitle' : 'settingsSearchGeminiModels')}
      </h3>

      {!isEditingList && (
        <button
          type="button"
          onClick={() => setIsEditingList(true)}
          className={`flex min-h-11 max-w-[50%] items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-[var(--theme-text-link)] transition-colors hover:bg-[var(--theme-bg-tertiary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
        >
          <Pencil size={15} aria-hidden className="shrink-0" />
          {t('settingsEditModelList')}
        </button>
      )}
    </div>
  );
};
