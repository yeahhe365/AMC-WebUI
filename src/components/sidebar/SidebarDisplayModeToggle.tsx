import React from 'react';
import { Check, ListFilter } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItemIndicator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/shared/DropdownMenu';
import { SIDEBAR_TOOL_BUTTON_CLASS } from './sidebarStyles';
import type { HistoryDisplayMode } from './useHistorySidebarLogic';

interface SidebarDisplayModeToggleProps {
  displayMode: HistoryDisplayMode;
  onDisplayModeChange: (mode: HistoryDisplayMode) => void;
}

export const SidebarDisplayModeToggle: React.FC<SidebarDisplayModeToggleProps> = ({
  displayMode,
  onDisplayModeChange,
}) => {
  const { t } = useI18n();

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('historyViewOptions')}
          title={t('historyViewOptions')}
          className={`${SIDEBAR_TOOL_BUTTON_CLASS} data-[state=open]:bg-[var(--theme-bg-tertiary)]`}
        >
          <ListFilter size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent portalled={false} align="end">
        <DropdownMenuRadioGroup value={displayMode}>
          {(['group', 'time'] as const).map((mode) => (
            <DropdownMenuRadioItem
              key={mode}
              value={mode}
              onSelect={() => onDisplayModeChange(mode)}
              title={mode === 'time' ? t('historyReorderDisabledInTimeView') : undefined}
              className="flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-2.5 text-sm text-[var(--theme-text-primary)] outline-none data-[highlighted]:bg-[var(--theme-bg-tertiary)] [@media(hover:none)]:min-h-10"
            >
              <span className="grid size-4 shrink-0 place-items-center text-[var(--theme-text-secondary)]">
                <DropdownMenuItemIndicator>
                  <Check size={14} strokeWidth={2} aria-hidden="true" />
                </DropdownMenuItemIndicator>
              </span>
              {t(mode === 'group' ? 'historyDisplayModeGroup' : 'historyDisplayModeTime')}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
