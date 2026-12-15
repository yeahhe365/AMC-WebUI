import React, { useId } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { type SavedScenario } from '@/types';
import { Download, Edit3, Trash2, Eye, Copy, MoreHorizontal, type LucideIcon } from 'lucide-react';
import { SMALL_ICON_BUTTON_CLASS } from '@/constants/buttonClasses';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { CATEGORY_META, getCategory } from '@/features/scenarios/scenarioCategories';
import { interpolate } from '@/i18n/interpolate';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/shared/DropdownMenu';

interface ScenarioItemProps {
  scenario: SavedScenario;
  icon?: LucideIcon;
  isSystem: boolean;
  isBuiltin?: boolean;
  onLoad: (scenario: SavedScenario) => void;
  onEdit?: (scenario: SavedScenario) => void;
  onDelete?: (id: string) => void;
  onDuplicate: (scenario: SavedScenario) => void;
  onExport: (scenario: SavedScenario) => void;
  onView?: (scenario: SavedScenario) => void;
}

export const ScenarioItem: React.FC<ScenarioItemProps> = ({
  scenario,
  icon,
  isSystem,
  isBuiltin = false,
  onLoad,
  onEdit,
  onDelete,
  onDuplicate,
  onExport,
  onView,
}) => {
  const { t } = useI18n();
  const descriptionId = useId();
  const Icon = icon ?? CATEGORY_META[getCategory(scenario.category)]?.icon ?? CATEGORY_META.custom.icon;
  const messageCount = scenario.messages.length;
  const hasSystemPrompt = !!scenario.systemInstruction;

  const previewText =
    scenario.description ||
    (scenario.messages.length > 0
      ? scenario.messages[0].content
      : scenario.systemInstruction || t('scenariosPreviewFallback'));

  const secondaryActions: Array<{
    key: string;
    label: string;
    icon: React.ElementType;
    onSelect: () => void;
    danger?: boolean;
  }> = [];

  if (isSystem && onView) {
    secondaryActions.push({
      key: 'view',
      label: t('scenariosViewTitle'),
      icon: Eye,
      onSelect: () => onView(scenario),
    });
  }
  if (!isSystem && onEdit) {
    secondaryActions.push({
      key: 'edit',
      label: t('scenariosEditScenarioTitle'),
      icon: Edit3,
      onSelect: () => onEdit(scenario),
    });
  }
  secondaryActions.push({
    key: 'duplicate',
    label: t('scenariosDuplicateTitle'),
    icon: Copy,
    onSelect: () => onDuplicate(scenario),
  });
  secondaryActions.push({
    key: 'export',
    label: t('scenariosExportSingleTitle'),
    icon: Download,
    onSelect: () => onExport(scenario),
  });
  if (!isSystem && onDelete) {
    secondaryActions.push({
      key: 'delete',
      label: t('scenariosDeleteScenarioTitle'),
      icon: Trash2,
      onSelect: () => onDelete(scenario.id),
      danger: true,
    });
  }

  const editAction = !isSystem && onEdit ? () => onEdit(scenario) : null;

  return (
    <li className="group relative flex min-w-0 items-center gap-1 rounded-lg pl-2 pr-1 transition-colors hover:bg-[var(--theme-bg-tertiary)]/70 focus-within:bg-[var(--theme-bg-tertiary)]/70 sm:pl-3 sm:pr-2">
      <button
        type="button"
        onClick={() => onLoad(scenario)}
        className={`flex min-h-11 min-w-0 flex-1 items-start gap-2.5 rounded-md py-2.5 text-left sm:gap-3 [@media(max-height:480px)]:py-1 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
        aria-label={`${scenario.title}. ${t('scenariosUseButtonTitle')}`}
        aria-describedby={descriptionId}
        title={t('scenariosUseButtonTitle')}
      >
        <Icon
          size={18}
          strokeWidth={1.75}
          aria-hidden
          className="mt-0.5 shrink-0 text-[var(--theme-text-secondary)] group-hover:text-[var(--theme-text-link)]"
        />
        <span className="min-w-0">
          <span className="line-clamp-2 wrap-anywhere text-sm font-semibold text-[var(--theme-text-primary)]">
            {scenario.title}
          </span>
          <span
            id={descriptionId}
            className="mt-0.5 line-clamp-2 wrap-anywhere text-pretty text-xs leading-relaxed text-[var(--theme-text-secondary)] [@media(max-height:480px)]:leading-4"
          >
            {previewText}
          </span>
          {!isBuiltin && (messageCount > 0 || hasSystemPrompt) && (
            <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-[var(--theme-text-tertiary)]">
              {messageCount > 0 && (
                <span className="tabular-nums">
                  {interpolate(t('scenariosMessageCount'), { count: String(messageCount) })}
                </span>
              )}
              {hasSystemPrompt && <span>{t('scenariosSystemPromptLabel')}</span>}
            </span>
          )}
        </span>
      </button>

      {editAction && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            editAction();
          }}
          className={`${SMALL_ICON_BUTTON_CLASS} hidden sm:[@media(hover:hover)]:inline-flex opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus:opacity-100 focus:pointer-events-auto`}
          title={t('scenariosEditScenarioTitle')}
          aria-label={t('scenariosEditScenarioTitle')}
        >
          <Edit3 size={15} />
        </button>
      )}

      <div className="relative shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={`${SMALL_ICON_BUTTON_CLASS} inline-flex size-8 items-center justify-center [@media(pointer:coarse)]:size-11 data-[state=open]:bg-[var(--theme-bg-secondary)] data-[state=open]:text-[var(--theme-text-primary)]`}
              title={t('scenariosMoreActions')}
              aria-label={t('scenariosActionsAria')}
            >
              <MoreHorizontal size={17} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-44 py-1" side="bottom" align="end">
            {secondaryActions.map((action) => {
              const ActionIcon = action.icon;
              return (
                <DropdownMenuItem
                  key={action.key}
                  onClick={(event) => {
                    event.stopPropagation();
                    action.onSelect();
                  }}
                  variant={action.danger ? 'danger' : 'default'}
                  className="gap-2.5 px-3 py-1.5 cursor-pointer text-xs [@media(pointer:coarse)]:min-h-11"
                >
                  <ActionIcon size={14} />
                  <span>{action.label}</span>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
};
