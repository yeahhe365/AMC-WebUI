import React from 'react';
import { GripVertical, MoreVertical, Edit, Copy, Trash2, Activity } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ThirdPartyConnection } from '@/types';
import { ProviderAvatar } from '@/components/settings/sections/providers/ProviderAvatar';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/shared/DropdownMenu';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { SETTINGS_NAV_ACTIVE_CLASS, SETTINGS_NAV_IDLE_CLASS } from '@/constants/designTokens';
import { formatLatency, type ConnectionHealthProbeResult } from '@/utils/third-party/thirdPartyDiagnostics';

interface SortableProviderItemProps {
  connection: ThirdPartyConnection;
  isSelected: boolean;
  healthResult?: ConnectionHealthProbeResult;
  onSelect: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onProbe: () => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

export const SortableProviderItem: React.FC<SortableProviderItemProps> = ({
  connection,
  isSelected,
  healthResult,
  onSelect,
  onEdit,
  onDuplicate,
  onDelete,
  onProbe,
  t,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: connection.id,
  });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : 'auto',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative flex items-center gap-1 rounded-lg px-1 py-1 select-none transition-colors ${
        isSelected ? SETTINGS_NAV_ACTIVE_CLASS : SETTINGS_NAV_IDLE_CLASS
      } ${isDragging ? 'opacity-50 shadow-lg' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className={`grid h-9 w-6 pointer-coarse:size-11 shrink-0 cursor-grab touch-none place-items-center rounded-md text-[var(--theme-text-tertiary)] active:cursor-grabbing ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
        aria-label={t('dragToReorder')}
      >
        <GripVertical size={14} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onSelect}
        aria-label={connection.name}
        aria-current={isSelected || undefined}
        className={`flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg text-left ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
      >
        <ProviderAvatar
          name={connection.name}
          templateId={connection.templateId}
          size={26}
          icon={connection.icon}
          className={!connection.enabled ? 'grayscale opacity-75' : undefined}
        />

        <div className="min-w-0 flex-1">
          <span
            className={`line-clamp-3 wrap-anywhere text-sm leading-snug ${
              isSelected
                ? 'text-[var(--theme-text-primary)] font-semibold'
                : connection.enabled
                  ? 'text-[var(--theme-text-primary)]'
                  : 'text-[var(--theme-text-secondary)]'
            }`}
            title={connection.name}
          >
            {connection.name}
          </span>
          {connection.notes && (
            <span
              className="mt-0.5 line-clamp-2 wrap-anywhere text-xs font-normal leading-snug text-[var(--theme-text-secondary)]"
              title={connection.notes}
            >
              {connection.notes}
            </span>
          )}
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-1">
        {healthResult ? (
          <span
            className={`px-1.5 py-0.5 text-nano font-mono font-medium rounded-md flex items-center gap-1 cursor-default ${
              healthResult.status === 'success'
                ? healthResult.latencyMs < 500
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
            }`}
            title={
              healthResult.status === 'success'
                ? `${formatLatency(healthResult.latencyMs)} (${healthResult.grade})`
                : healthResult.diagnosticTip || healthResult.errorMessage || t('thirdPartyConnectionFailed')
            }
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                healthResult.status === 'success'
                  ? healthResult.latencyMs < 500
                    ? 'bg-emerald-500'
                    : 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
            />
            <span>{healthResult.status === 'success' ? formatLatency(healthResult.latencyMs) : 'ERR'}</span>
          </span>
        ) : connection.enabled ? (
          <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-xs" title={t('enabled')} />
        ) : (
          <span className="w-2 h-2 rounded-full bg-[var(--theme-border-secondary)] opacity-40" title={t('disabled')} />
        )}

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            type="button"
            className={`grid size-11 cursor-pointer place-items-center rounded-lg text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] data-[state=open]:bg-[var(--theme-bg-tertiary)] [@media(pointer:fine)]:size-8 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
            aria-label={t('thirdPartyProviderActions', { name: connection.name })}
            title={t('thirdPartyProviderActions', { name: connection.name })}
          >
            <MoreVertical size={16} aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEdit} className="min-h-9">
              <Edit size={14} aria-hidden="true" />
              {t('edit')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onProbe} className="min-h-9">
              <Activity size={14} aria-hidden="true" />
              {t('thirdPartyTestSpeed')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onDuplicate} className="min-h-9">
              <Copy size={14} aria-hidden="true" />
              {t('thirdPartyDuplicate')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onDelete} className="min-h-9" variant="danger">
              <Trash2 size={14} aria-hidden="true" />
              {t('delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};
