import React from 'react';
import {
  BrainCircuit,
  Eye,
  Ear,
  Video,
  FileText,
  Wrench,
  Globe,
  Code2,
  Image as ImageIcon,
  Sparkles,
  Cpu,
  Check,
} from 'lucide-react';
import type { ModelOption } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import {
  getModelSpecification,
  formatThinkingLevelSpec,
  type ModelCapabilityTag,
  type ModelModalityId,
} from '@/utils/model/modelSpecifications';
import surface from './ModelPickerSurface.module.css';

interface ModelDetailCardProps {
  model: ModelOption;
  renderModelIcon?: (model: ModelOption) => React.ReactNode;
  className?: string;
  selectionStatus?: 'selected' | 'preview';
}

const MODALITY_ICONS: Record<ModelModalityId, React.ElementType> = {
  vision: Eye,
  audio: Ear,
  video: Video,
};

const CAPABILITY_ICONS: Record<ModelCapabilityTag['category'], React.ElementType> = {
  reasoning: BrainCircuit,
  tools: Wrench,
  search: Globe,
  code: Code2,
  image: ImageIcon,
  pdf: FileText,
  vision: Eye,
  audio: Ear,
};

const SECTION_LABEL_CLASS = 'text-[11px] font-medium text-[var(--theme-text-tertiary)]';
const FEATURE_CLASS = 'flex min-w-0 items-start gap-1.5 text-xs leading-4 text-[var(--theme-text-secondary)]';
const ICON_STYLE = 'mt-0.5 shrink-0 text-[var(--theme-text-tertiary)]';
const SEPARATOR_CLASS = 'border-[var(--theme-border-secondary)]/60';

export const ModelDetailCard: React.FC<ModelDetailCardProps> = ({
  model,
  renderModelIcon,
  className = '',
  selectionStatus,
}) => {
  const { t } = useI18n();
  const spec = getModelSpecification(model);

  const description = (spec.descriptionKey ? t(spec.descriptionKey) : undefined) || spec.description;
  const thinkingLevelDisplay =
    formatThinkingLevelSpec(spec.thinkingLevelSpec, t) || spec.thinkingLevelRange || spec.thinkingBudgetRange;

  const displayCapabilities = spec.capabilities.filter((cap) => cap.category !== 'vision' && cap.category !== 'audio');

  return (
    <div
      data-testid="model-detail-card"
      data-model-selection-status={selectionStatus}
      className={`${surface.panel} pointer-events-auto w-72 space-y-3.5 p-4 sm:w-80 ${className}`}
    >
      <div className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--theme-bg-tertiary)]/70 text-[var(--theme-text-primary)]">
            {renderModelIcon ? renderModelIcon(model) : <Cpu size={16} aria-hidden="true" />}
          </div>
          <div className="min-w-0 flex-1">
            <h4
              className="truncate text-[15px] leading-5 font-semibold text-[var(--theme-text-primary)]"
              title={spec.modelName}
            >
              {spec.modelName}
            </h4>
            <p
              className="truncate font-mono text-[11px] leading-4 text-[var(--theme-text-tertiary)]"
              title={spec.modelId}
            >
              {spec.modelId}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] leading-4 text-[var(--theme-text-tertiary)]">
          <span>{spec.providerDisplayName}</span>
          {selectionStatus === 'selected' && (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--theme-text-link)]">
              <Check size={12} aria-hidden="true" />
              {t('modelPickerDetailSelected')}
            </span>
          )}
          {selectionStatus === 'preview' && (
            <span className="inline-flex items-center gap-1">
              <Eye size={12} aria-hidden="true" />
              {t('modelPickerDetailPreview')}
            </span>
          )}
        </div>
      </div>

      {description && <p className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">{description}</p>}

      <div className={`space-y-2.5 border-t pt-3 ${SEPARATOR_CLASS}`}>
        <dl className="grid grid-cols-2">
          <div className="min-w-0 space-y-0.5 pr-3">
            <dt className={SECTION_LABEL_CLASS}>{t('modelCardContext')}</dt>
            <dd className="text-sm font-semibold text-[var(--theme-text-primary)] tabular-nums">
              {spec.contextWindow}
            </dd>
          </div>
          <div className={`min-w-0 space-y-0.5 border-l pl-3 ${SEPARATOR_CLASS}`}>
            <dt className={SECTION_LABEL_CLASS}>{t('modelCardOutput')}</dt>
            <dd className="text-sm font-semibold text-[var(--theme-text-primary)] tabular-nums">
              {spec.maxOutput ?? '—'}
            </dd>
          </div>
        </dl>
        {thinkingLevelDisplay && (
          <dl className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
            <dt className={SECTION_LABEL_CLASS}>
              {spec.thinkingLevelSpec || spec.thinkingLevelRange
                ? t('modelCardThinkingLevel') || t('modelCardThinking')
                : t('modelCardThinking')}
            </dt>
            <dd className="font-medium text-[var(--theme-text-secondary)] tabular-nums">{thinkingLevelDisplay}</dd>
          </dl>
        )}
      </div>

      {(Boolean(spec.modalities?.length) || displayCapabilities.length > 0) && (
        <div className={`space-y-3 border-t pt-3 ${SEPARATOR_CLASS}`}>
          {spec.modalities && spec.modalities.length > 0 && (
            <div className="space-y-1.5">
              <h5 className={SECTION_LABEL_CLASS}>{t('modelCardModalities')}</h5>
              <ul className="flex flex-wrap gap-x-3.5 gap-y-1.5">
                {spec.modalities.map((modality) => {
                  const Icon = MODALITY_ICONS[modality.id] || Eye;

                  return (
                    <li key={modality.id} className={FEATURE_CLASS}>
                      <Icon size={12} className={ICON_STYLE} aria-hidden="true" />
                      <span>{t(modality.labelKey) || modality.defaultLabel}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {displayCapabilities.length > 0 && (
            <div className="space-y-1.5">
              <h5 className={SECTION_LABEL_CLASS}>{t('modelCardCapabilities')}</h5>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                {displayCapabilities.map((cap) => {
                  const Icon = CAPABILITY_ICONS[cap.category] || Sparkles;

                  return (
                    <li key={cap.id} className={FEATURE_CLASS}>
                      <Icon size={12} className={ICON_STYLE} aria-hidden="true" />
                      <span>{t(cap.labelKey) || cap.defaultLabel}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
