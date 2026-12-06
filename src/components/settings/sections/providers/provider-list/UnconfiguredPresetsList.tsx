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
    <div className="space-y-1 pt-1 border-t border-[var(--theme-border-secondary)]/30">
      <h3 className="px-2 py-0.5 text-xs font-medium text-[var(--theme-text-secondary)]">
        {t('thirdPartyTabPresets')}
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
            aria-pressed={isSelected}
            className={`relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] ${
              isSelected
                ? 'bg-[var(--theme-bg-secondary)] shadow-xs ring-1 ring-[var(--theme-border-focus)]/40 font-medium'
                : 'hover:bg-[var(--theme-bg-secondary)]/50'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <ProviderAvatar name={preset.name} templateId={preset.id} size={26} />
              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm text-[var(--theme-text-primary)]">{preset.name}</span>
                {preset.description && (
                  <div className="text-[10px] text-[var(--theme-text-secondary)]/70 truncate mt-0.5">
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
