import React, { useId } from 'react';
import type { ModelOption, ThirdPartyApiProtocol } from '@/types';
import { Modal } from '@/components/shared/Modal';
import { useI18n } from '@/contexts/I18nContext';
import { useModelConfigLogic } from './model-config/useModelConfigLogic';
import { ModelConfigHeader } from './model-config/ModelConfigHeader';
import { ModelConfigInfoTab } from './model-config/ModelConfigInfoTab';
import { ModelConfigParametersTab } from './model-config/ModelConfigParametersTab';
import { ModelConfigFooter } from './model-config/ModelConfigFooter';
import { SETTINGS_ERROR_NOTICE_CLASS } from '@/constants/designTokens';

export interface ModelConfigModalProps {
  isOpen: boolean;
  model: ModelOption | null;
  protocol?: ThirdPartyApiProtocol | 'gemini';
  existingModelIds?: string[];
  onClose: () => void;
  onSave: (updates: Partial<ModelOption>) => void;
}

export const ModelConfigModal: React.FC<ModelConfigModalProps> = ({
  isOpen,
  model,
  protocol,
  existingModelIds = [],
  onClose,
  onSave,
}) => {
  const { t } = useI18n();
  const tabsId = useId();
  const logic = useModelConfigLogic({
    model,
    protocol,
    existingModelIds,
    onClose,
    onSave,
  });

  if (!isOpen || !model) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={t('settingsModelConfigTitle')}
      contentClassName="custom-scrollbar flex max-h-[calc(100dvh-1rem)] w-full max-w-lg flex-col gap-3 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] p-3 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-5 [@media(max-height:480px)]:gap-1.5 [@media(max-height:480px)]:py-2"
    >
      <ModelConfigHeader
        modelId={model.id}
        modelName={model.name}
        name={logic.name}
        id={logic.id}
        tabsId={tabsId}
        activeTab={logic.activeTab}
        setActiveTab={logic.setActiveTab}
        onClose={onClose}
      />

      <div
        key={logic.activeTab}
        role="tabpanel"
        id={`${tabsId}-panel`}
        aria-labelledby={`${tabsId}-${logic.activeTab}`}
        className="custom-scrollbar min-h-24 flex-1 overflow-y-auto pr-1"
      >
        {logic.activeTab === 'info' ? (
          <ModelConfigInfoTab
            name={logic.name}
            setName={logic.setName}
            id={logic.id}
            setId={logic.setId}
            copiedId={logic.copiedId}
            handleCopyId={logic.handleCopyId}
            isPinned={logic.isPinned}
            setIsPinned={logic.setIsPinned}
            contextWindow={logic.contextWindow}
            setContextWindow={logic.setContextWindow}
            capabilities={logic.capabilities}
            toggleCapability={logic.toggleCapability}
          />
        ) : (
          <ModelConfigParametersTab
            temperature={logic.temperature}
            setTemperature={logic.setTemperature}
            topP={logic.topP}
            setTopP={logic.setTopP}
            maxOutputTokens={logic.maxOutputTokens}
            setMaxOutputTokens={logic.setMaxOutputTokens}
            topK={logic.topK}
            setTopK={logic.setTopK}
            presencePenalty={logic.presencePenalty}
            setPresencePenalty={logic.setPresencePenalty}
            frequencyPenalty={logic.frequencyPenalty}
            setFrequencyPenalty={logic.setFrequencyPenalty}
            stopSequencesStr={logic.stopSequencesStr}
            setStopSequencesStr={logic.setStopSequencesStr}
            seed={logic.seed}
            setSeed={logic.setSeed}
            reasoningEffort={logic.reasoningEffort}
            setReasoningEffort={logic.setReasoningEffort}
            thinkingBudget={logic.thinkingBudget}
            setThinkingBudget={logic.setThinkingBudget}
            thinkingLevel={logic.thinkingLevel}
            setThinkingLevel={logic.setThinkingLevel}
            thinkingLevels={logic.thinkingLevels}
            showThinkingBudget={logic.showThinkingBudget}
            isOpenAI={logic.isOpenAI}
            isGemini={logic.isGemini}
            showSamplingControls={logic.showSamplingControls}
          />
        )}
      </div>

      {logic.validationMessage && (
        <p role="alert" className={`${SETTINGS_ERROR_NOTICE_CLASS} shrink-0 p-2 text-xs leading-relaxed`}>
          {logic.validationMessage}
        </p>
      )}
      <ModelConfigFooter
        onResetParameters={logic.activeTab === 'parameters' ? logic.handleResetParameters : undefined}
        onClose={onClose}
        onSave={logic.handleSave}
      />
    </Modal>
  );
};
