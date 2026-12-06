import React from 'react';
import { Settings, Copy } from 'lucide-react';
import type { ThirdPartyConnection } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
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

  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--theme-border-secondary)]/30 bg-[var(--theme-bg-primary)] px-4 py-3.5 sm:gap-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <ProviderAvatar name={connection.name} templateId={connection.templateId} size={28} icon={connection.icon} />
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-[var(--theme-text-primary)] truncate">{connection.name}</h2>
          {connection.notes && (
            <p className="truncate text-xs text-[var(--theme-text-secondary)]">{connection.notes}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenEdit}
          className="shrink-0 cursor-pointer rounded-lg p-1.5 text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
          title={t('thirdPartyConfigureProvider')}
        >
          <Settings size={15} />
        </button>
        {onDuplicateConnection && (
          <button
            type="button"
            data-testid="provider-duplicate-button"
            onClick={onDuplicateConnection}
            className="shrink-0 cursor-pointer rounded-lg p-1.5 text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
            title={t('thirdPartyDuplicate')}
            aria-label={t('thirdPartyDuplicate')}
          >
            <Copy size={15} />
          </button>
        )}
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        <Toggle
          checked={connection.enabled}
          onChange={(checked) => onUpdateConnection({ enabled: checked })}
          ariaLabel={connection.enabled ? t('enabled') : t('disabled')}
        />
      </div>
    </div>
  );
};
