import React from 'react';
import type { TemplatePresetMeta } from '@/utils/third-party/thirdPartyApiProviders';
import { useI18n } from '@/contexts/I18nContext';
import { ProviderAvatar } from '@/components/settings/sections/providers/ProviderAvatar';

interface UnconfiguredPresetsListProps {
  filteredPresets: TemplatePresetMeta[];
  selectedConnectionId: string | null;
  onSelectConnection: (key: string) => void;
}

export const UnconfiguredPresetsList: React.FC<UnconfiguredPresetsListProps> = ({
  filteredPresets,
  selectedConnectionId,
  onSelectConnection,
}) => {
  const { t } = useI18n();

  if (filteredPresets.length === 0) return null;

  return (
    <div className="space-y-1 not-first:border-t not-first:border-[var(--theme-border-secondary)]/30 not-first:pt-1">
      <h3 className="flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium text-[var(--theme-text-secondary)]">
        {t('thirdPartyTabPresets')}
        <span className="text-[10px] tabular-nums">{filteredPresets.length}</span>
      </h3>

      {filteredPresets.map((preset) => {
        const presetKey = `preset:${preset.id}`;
        const isSelected = selectedConnectionId === presetKey;
        return (
          <button
            type="button"
            key={preset.id}
            data-testid={`preset-item-${preset.id}`}
            onClick={() => onSelectConnection(presetKey)}
            aria-current={isSelected || undefined}
            className={`relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] ${
              isSelected
                ? 'bg-[var(--theme-bg-secondary)] shadow-xs ring-1 ring-[var(--theme-border-focus)]/40 font-medium'
                : 'hover:bg-[var(--theme-bg-secondary)]/50'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <ProviderAvatar name={preset.name} templateId={preset.id} size={26} />
              <div className="min-w-0 flex-1">
                <span className="block wrap-anywhere text-sm text-[var(--theme-text-primary)]">{preset.name}</span>
                {preset.description && (
                  <div className="mt-0.5 wrap-anywhere text-xs leading-snug text-[var(--theme-text-secondary)]">
                    {preset.description}
                  </div>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
