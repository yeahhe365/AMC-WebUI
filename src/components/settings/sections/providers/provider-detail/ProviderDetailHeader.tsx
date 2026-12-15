import React from 'react';
import { Settings, Copy } from 'lucide-react';
import type { ThirdPartyConnection } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS, SMALL_ICON_BUTTON_CLASS } from '@/constants/buttonClasses';
import { Toggle } from '@/components/shared/Toggle';
import { ProviderAvatar } from '@/components/settings/sections/providers/ProviderAvatar';

export interface ProviderDetailHeaderProps {
  connection: ThirdPartyConnection;
  onUpdateConnection: (updates: Partial<ThirdPartyConnection>) => void;
  onDuplicateConnection?: () => void;
  onOpenEdit: () => void;
}

export const ProviderDetailHeader: React.FC<ProviderDetailHeaderProps> = ({
  connection,
  onUpdateConnection,
  onDuplicateConnection,
  onOpenEdit,
}) => {
  const { t } = useI18n();
  const actionClassName = `${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} cursor-pointer`;

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--theme-border-secondary)]/30 bg-[var(--theme-bg-primary)] px-4 py-2 sm:px-6 sm:py-3 [@media(max-height:480px)]:flex-nowrap [@media(max-height:480px)]:py-1">
      <div className="flex min-w-0 max-w-full flex-auto items-center gap-2 sm:gap-3">
        <ProviderAvatar name={connection.name} templateId={connection.templateId} size={28} icon={connection.icon} />
        <div className="min-w-0">
          <h2
            tabIndex={-1}
            title={connection.name}
            className="line-clamp-2 wrap-anywhere text-base font-semibold leading-snug text-[var(--theme-text-primary)] rounded-sm focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] [@media(max-height:480px)]:line-clamp-1"
          >
            {connection.name}
          </h2>
          {connection.notes && (
            <p className="truncate text-xs text-[var(--theme-text-secondary)]">{connection.notes}</p>
          )}
        </div>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenEdit}
          className={actionClassName}
          title={t('thirdPartyConfigureProvider')}
          aria-label={t('thirdPartyConfigureProvider')}
        >
          <Settings size={15} aria-hidden="true" />
        </button>
        {onDuplicateConnection && (
          <button
            type="button"
            data-testid="provider-duplicate-button"
            onClick={onDuplicateConnection}
            className={actionClassName}
            title={t('thirdPartyDuplicate')}
            aria-label={t('thirdPartyDuplicate')}
          >
            <Copy size={15} aria-hidden="true" />
          </button>
        )}
        <Toggle
          checked={connection.enabled}
          onChange={(checked) => onUpdateConnection({ enabled: checked })}
          ariaLabel={connection.name}
        />
      </div>
    </div>
  );
};
