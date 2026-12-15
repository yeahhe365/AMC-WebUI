import React, { useRef } from 'react';
import {
  Square,
  CheckSquare,
  Pin,
  Eye,
  EyeOff,
  Lightbulb,
  Wrench,
  Settings,
  Trash2,
  Activity,
  Loader2,
  MoreHorizontal,
} from 'lucide-react';
import type { ModelOption, ThirdPartyApiProtocol, ThirdPartyTemplateId } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { ProviderAvatar } from '@/components/settings/sections/providers/ProviderAvatar';
import { isMusicGenerationModel } from '@/utils/model/modelCapabilities';
import { formatContextWindow, getOrInferModelCapabilities } from '@/utils/model/knownModelsCatalog';
import { formatLatency, getLatencyBadgeStyles } from '@/utils/third-party/thirdPartyDiagnostics';
import type { StoredModelProbeResult } from '@/stores/providerUiStore';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/shared/DropdownMenu';

const ROW_ACTION_CLASS = `hidden size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] disabled:opacity-50 @min-[36rem]/model-catalog:inline-flex [@media(pointer:coarse)]:size-11 ${FOCUS_VISIBLE_RING_INSET_CLASS}`;

export interface ProviderModelRowProps {
  model: ModelOption;
  protocol?: ThirdPartyApiProtocol | 'gemini';
  templateId?: ThirdPartyTemplateId;
  isSelected: boolean;
  isBatchMode: boolean;
  onToggleSelect: (modelId: string) => void;
  onUpdate: (modelId: string, updates: Partial<ModelOption>) => void;
  onProbeSingle: (modelId: string) => void;
  isProbing: boolean;
  probeResult?: StoredModelProbeResult;
  onOpenConfig: (model: ModelOption) => void;
  onDelete: (model: ModelOption) => void;
}

const ModelRow: React.FC<ProviderModelRowProps> = ({
  model,
  protocol,
  templateId,
  isSelected,
  isBatchMode,
  onToggleSelect,
  onUpdate,
  onProbeSingle,
  isProbing,
  probeResult,
  onOpenConfig,
  onDelete,
}) => {
  const { t } = useI18n();
  const isVisible = model.visibleInSelector !== false;
  const isThinking = Boolean(model.enableThinking);
  const isTools = model.enableTools !== false;
  const isPinned = Boolean(model.isPinned);
  const toggleVisible = () => onUpdate(model.id, { visibleInSelector: !isVisible });
  const isMusic = isMusicGenerationModel(model.id);
  const probeLabel = t(protocol === 'gemini' && isMusic ? 'thirdPartyProbeMusicSample' : 'thirdPartyProbeSingleModel');
  const caps = getOrInferModelCapabilities(model);
  const details = [
    caps.free && t('thirdPartyCapabilityFree'),
    formatContextWindow(model.contextWindow),
    (caps.thinking || isThinking) && t('thirdPartyCapabilityThinking'),
    caps.vision && t('thirdPartyCapabilityVision'),
    caps.image && t('thirdPartyCapabilityImage'),
    caps.embedding && t('thirdPartyCapabilityEmbedding'),
    isMusic ? t('thirdPartyCapabilityMusic') : caps.audio && t('thirdPartyCapabilityAudio'),
  ].filter((detail): detail is string => Boolean(detail));
  const afterMenuClose = useRef<(() => void) | null>(null);

  return (
    <div
      role="group"
      aria-label={model.name || model.id}
      className={`flex min-h-14 items-center gap-1 px-1 py-2 transition-colors @min-[36rem]/model-catalog:gap-3 @min-[36rem]/model-catalog:px-2 ${
        isSelected
          ? 'bg-[var(--theme-bg-accent)]/10'
          : 'hover:bg-[var(--theme-bg-secondary)] focus-within:bg-[var(--theme-bg-secondary)]'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {(isBatchMode || isSelected) && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleSelect(model.id);
            }}
            className={`${SETTINGS_TOUCH_ICON_TARGET_CLASS} size-8 cursor-pointer rounded-lg text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
            aria-pressed={isSelected}
            title={isSelected ? t('thirdPartyDeselectModel') || 'Deselect' : t('thirdPartySelectModel') || 'Select'}
          >
            {isSelected ? <CheckSquare size={16} className="text-[var(--theme-border-focus)]" /> : <Square size={16} />}
          </button>
        )}

        <ProviderAvatar
          name={model.name || model.id}
          modelId={model.id}
          modelName={model.name}
          templateId={templateId}
          size={24}
          className={`shrink-0 text-micro ${!isVisible ? 'grayscale opacity-75' : ''} ${isBatchMode || isSelected ? '@max-[28rem]/model-catalog:hidden' : ''}`}
        />

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 @min-[36rem]/model-catalog:grid @min-[36rem]/model-catalog:grid-cols-[minmax(0,1fr)_minmax(9rem,37%)]">
          <span
            data-model-row-name
            className={`line-clamp-3 basis-full text-sm leading-5 font-medium wrap-anywhere @min-[36rem]/model-catalog:col-start-1 ${
              isVisible ? 'text-[var(--theme-text-primary)]' : 'text-[var(--theme-text-secondary)]'
            }`}
            title={model.name || model.id}
          >
            {model.name || model.id}
          </span>
          {model.name && model.name !== model.id && (
            <div
              title={model.id}
              className="min-w-0 max-w-full truncate font-mono text-micro leading-4 text-[var(--theme-text-tertiary)] @min-[36rem]/model-catalog:col-start-1"
            >
              {model.id}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-micro leading-4 text-[var(--theme-text-secondary)] @min-[36rem]/model-catalog:col-start-2 @min-[36rem]/model-catalog:row-span-2 @min-[36rem]/model-catalog:row-start-1 @min-[36rem]/model-catalog:text-xs">
            {isPinned && <Pin size={12} role="img" aria-label={t('settingsPinnedModel')} />}
            {!isVisible && (
              <EyeOff
                size={13}
                role="img"
                aria-label={t('thirdPartyModelHiddenTooltip')}
                className="@min-[36rem]/model-catalog:hidden"
              />
            )}
            {details.map((detail) => (
              <span key={detail}>{detail}</span>
            ))}
            {isProbing ? (
              <span className="inline-flex items-center gap-1 text-[var(--theme-text-link)]">
                <Loader2 size={10} className="animate-spin" />
                <span>{t('thirdPartyTesting') || 'Testing...'}</span>
              </span>
            ) : probeResult?.status === 'skipped' ? (
              <span className="text-[var(--theme-text-tertiary)]" title={t('thirdPartyProbeSkippedHint')}>
                {t('thirdPartyProbeSkipped')}
              </span>
            ) : probeResult?.latencyMs === null ? (
              <span>
                {probeResult.status === 'partial'
                  ? t('apiConfigTestPartialSuccess')
                  : probeResult.status === 'success'
                    ? t('apiConfigTestSuccess')
                    : t('apiConfigTestFailed')}
              </span>
            ) : probeResult ? (
              probeResult.status === 'success' ? (
                <span
                  className={`inline-flex items-center gap-1 font-medium tabular-nums ${
                    getLatencyBadgeStyles(probeResult.grade).text
                  }`}
                  title={
                    t('thirdPartyLatencyTooltip', { latency: probeResult.latencyMs }) || `${probeResult.latencyMs}ms`
                  }
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${getLatencyBadgeStyles(probeResult.grade).dot}`} />
                  {probeResult.keyNumber != null && (
                    <span>{t('apiConfigTestKeyNumber', { number: probeResult.keyNumber })} · </span>
                  )}
                  <span>{formatLatency(probeResult.latencyMs)}</span>
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1 font-medium text-[var(--theme-text-danger)] cursor-help"
                  title={probeResult.errorMessage || probeResult.diagnosticTip || 'Test failed'}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-bg-danger)]" />
                  <span>
                    {probeResult.errorMessage?.includes('404')
                      ? '404'
                      : probeResult.errorMessage?.includes('401')
                        ? '401'
                        : probeResult.errorMessage?.includes('429')
                          ? '429'
                          : t('thirdPartyFailed') || 'Failed'}
                  </span>
                </span>
              )
            ) : null}
          </div>
        </div>
      </div>

      <div className="-mr-1 flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => onProbeSingle(model.id)}
          disabled={isProbing}
          className={`${ROW_ACTION_CLASS} ${
            probeResult?.status === 'success'
              ? 'text-[var(--theme-text-success)]'
              : probeResult?.status === 'error'
                ? 'text-[var(--theme-text-danger)]'
                : 'text-[var(--theme-text-tertiary)]'
          }`}
          title={probeLabel}
        >
          {isProbing ? <Loader2 size={13} className="animate-spin" /> : <Activity size={13} />}
        </button>

        <button
          type="button"
          onClick={toggleVisible}
          className={`${ROW_ACTION_CLASS} ${isVisible ? 'text-[var(--theme-text-secondary)]' : 'text-[var(--theme-text-tertiary)]'}`}
          aria-pressed={isVisible}
          title={
            isVisible
              ? t('thirdPartyModelVisibleTooltip') || 'Visible in picker'
              : t('thirdPartyModelHiddenTooltip') || 'Hidden in picker'
          }
        >
          {isVisible ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>

        <button
          type="button"
          onClick={() => onOpenConfig(model)}
          className={`${ROW_ACTION_CLASS} ${
            model.parameters && Object.keys(model.parameters).length > 0
              ? 'text-[var(--theme-text-link)] bg-[var(--theme-bg-accent)]/10'
              : 'text-[var(--theme-text-tertiary)]'
          }`}
          title={t('settingsModelConfigTitle') || 'Model Configuration'}
        >
          <Settings size={14} />
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={`${SETTINGS_TOUCH_ICON_TARGET_CLASS} size-9 cursor-pointer rounded-lg text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] @min-[36rem]/model-catalog:size-8`}
              title={t('shortcutsMoreActionsAria') || 'More options'}
              aria-label={t('shortcutsMoreActionsAria') || 'More options'}
            >
              <MoreHorizontal size={16} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56 max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto custom-scrollbar [@media(pointer:coarse)]:[&_[role=menuitem]]:min-h-11"
            onCloseAutoFocus={() => {
              // Opening a dialog while Radix is still hiding the settings pane
              // can leave that pane aria-hidden when the dialog closes.
              const action = afterMenuClose.current;
              afterMenuClose.current = null;
              action?.();
            }}
          >
            {!isBatchMode && !isSelected && (
              <DropdownMenuItem onSelect={() => onToggleSelect(model.id)}>
                <Square size={14} />
                <span>{t('thirdPartySelectModel')}</span>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onSelect={() => {
                afterMenuClose.current = () => onOpenConfig(model);
              }}
            >
              <Settings size={14} />
              <span>{t('settingsModelConfigTitle')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={toggleVisible}>
              {isVisible ? <EyeOff size={14} /> : <Eye size={14} />}
              <span>{t(isVisible ? 'thirdPartyHideModel' : 'thirdPartyShowModel')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onProbeSingle(model.id)} disabled={isProbing}>
              {isProbing ? <Loader2 size={14} className="animate-spin" /> : <Activity size={14} />}
              <span>{probeLabel}</span>
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => onUpdate(model.id, { enableThinking: !isThinking })}>
              <Lightbulb
                size={14}
                className={isThinking ? 'text-[var(--theme-text-link)]' : 'text-[var(--theme-text-secondary)]'}
              />
              <span>
                {isThinking
                  ? t('thirdPartyThinkingEnabledTooltip') || 'Thinking enabled'
                  : t('thirdPartyThinkingDisabledTooltip') || 'Thinking disabled'}
              </span>
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => onUpdate(model.id, { enableTools: !isTools })}>
              <Wrench
                size={14}
                className={isTools ? 'text-[var(--theme-text-link)]' : 'text-[var(--theme-text-secondary)]'}
              />
              <span>
                {isTools
                  ? t('thirdPartyToolsEnabledTooltip') || 'Tools enabled'
                  : t('thirdPartyToolsDisabledTooltip') || 'Tools disabled'}
              </span>
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => onUpdate(model.id, { isPinned: !isPinned })}>
              <Pin
                size={14}
                className={
                  isPinned ? 'text-[var(--theme-border-focus)] fill-current' : 'text-[var(--theme-text-secondary)]'
                }
              />
              <span>{isPinned ? t('historyUnpin') || 'Unpin model' : t('settingsPinModel') || 'Pin model'}</span>
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              variant="danger"
              onSelect={() => {
                afterMenuClose.current = () => onDelete(model);
              }}
            >
              <Trash2 size={14} />
              <span>{t('thirdPartyDeleteModel') || 'Delete model'}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};

export const ProviderModelRow = React.memo(ModelRow);
