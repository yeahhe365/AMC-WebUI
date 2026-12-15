import React from 'react';
import { Check, EyeOff, MoreHorizontal, Sparkles } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { IconNewGroup } from '@/components/icons';
import { useMultimodalSearchStore } from '@/stores/multimodalSearchStore';
import { useHistoryPrivacyStore } from '@/stores/historyPrivacyStore';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemIndicator,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/shared/DropdownMenu';
import { SIDEBAR_MENU_CLASS, SIDEBAR_TOOL_BUTTON_CLASS } from './sidebarStyles';
import type { HistoryDisplayMode } from './useHistorySidebarLogic';

interface SidebarHistoryOptionsProps {
  displayMode: HistoryDisplayMode;
  onDisplayModeChange?: (mode: HistoryDisplayMode) => void;
  onAddNewGroup: () => void;
  searchQuery: string;
}

const HISTORY_OPTION_CLASS = 'min-h-8 [@media(hover:none)]:min-h-10 [@media(hover:none)]:text-sm';
const HISTORY_VIEW_OPTION_CLASS = `flex cursor-pointer items-center gap-2 rounded-lg px-2.5 text-xs font-medium outline-none data-[highlighted]:bg-[var(--theme-bg-tertiary)] ${HISTORY_OPTION_CLASS}`;

export const SidebarHistoryOptions: React.FC<SidebarHistoryOptionsProps> = ({
  displayMode,
  onDisplayModeChange,
  onAddNewGroup,
  searchQuery,
}) => {
  const { t } = useI18n();
  const openMultimodalSearch = useMultimodalSearchStore((state) => state.openModal);
  const privacyEnabled = useHistoryPrivacyStore((state) => state.isEnabled);
  const setPrivacyEnabled = useHistoryPrivacyStore((state) => state.setIsEnabled);
  const optionLabelClass = 'px-2.5 pt-1.5 pb-1 text-nano font-semibold tracking-wide text-[var(--theme-text-tertiary)]';

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('historyOptions')}
          title={t('historyOptions')}
          className={`${SIDEBAR_TOOL_BUTTON_CLASS} data-[state=open]:bg-[var(--theme-bg-tertiary)]`}
        >
          {privacyEnabled ? (
            <EyeOff size={17} strokeWidth={2} className="text-[var(--theme-text-link)]" aria-hidden="true" />
          ) : (
            <MoreHorizontal size={17} strokeWidth={2} aria-hidden="true" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        portalled={false}
        align="end"
        className={`${SIDEBAR_MENU_CLASS} w-52`}
        aria-label={t('historyOptions')}
      >
        <DropdownMenuLabel className={optionLabelClass}>{t('historyViewSection')}</DropdownMenuLabel>
        {onDisplayModeChange && (
          <DropdownMenuRadioGroup aria-label={t('historyViewOptions')} value={displayMode}>
            {(['group', 'time'] as const).map((mode) => (
              <DropdownMenuRadioItem
                key={mode}
                value={mode}
                onSelect={() => onDisplayModeChange(mode)}
                title={mode === 'time' ? t('historyReorderDisabledInTimeView') : undefined}
                className={HISTORY_VIEW_OPTION_CLASS}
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
        )}
        <DropdownMenuCheckboxItem
          checked={privacyEnabled}
          onCheckedChange={setPrivacyEnabled}
          className={HISTORY_VIEW_OPTION_CLASS}
        >
          <EyeOff
            size={16}
            strokeWidth={2}
            className="shrink-0 text-[var(--theme-text-secondary)]"
            aria-hidden="true"
          />
          <span>{t('historyPrivacyMode')}</span>
          <DropdownMenuItemIndicator className="ml-auto shrink-0 text-[var(--theme-text-link)]">
            <Check size={14} strokeWidth={2} aria-hidden="true" />
          </DropdownMenuItemIndicator>
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className={optionLabelClass}>{t('historyActionsSection')}</DropdownMenuLabel>
        <DropdownMenuItem className={HISTORY_OPTION_CLASS} onSelect={() => openMultimodalSearch(searchQuery)}>
          <Sparkles
            size={16}
            strokeWidth={2}
            className="shrink-0 text-[var(--theme-text-secondary)]"
            aria-hidden="true"
          />
          {t('multimodalSearchTitle')}
        </DropdownMenuItem>
        <DropdownMenuItem className={HISTORY_OPTION_CLASS} onSelect={onAddNewGroup}>
          <IconNewGroup
            size={16}
            strokeWidth={2}
            className="shrink-0 text-[var(--theme-text-secondary)]"
            aria-hidden="true"
          />
          {t('newGroupAria')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
