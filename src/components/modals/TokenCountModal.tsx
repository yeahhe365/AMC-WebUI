import React, { useMemo } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Modal } from '@/components/shared/Modal';
import { type UploadedFile, type AppSettings, type ModelOption } from '@/types';
import { ChevronDown, X, Calculator, KeyRound } from 'lucide-react';
import { ModelPicker } from '@/components/shared/ModelPicker';
import { getModelIcon } from '@/components/shared/ModelIcon';
import { useTokenCountLogic } from '@/hooks/token-count/useTokenCountLogic';
import { TokenCountInput } from './token-count/TokenCountInput';
import { TokenCountFiles } from './token-count/TokenCountFiles';
import { TokenCountFooter } from './token-count/TokenCountFooter';
import { TokenCountApiKeyConfig } from './token-count/TokenCountApiKeyConfig';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';
import { getModelDisplayName, resolveRegisteredModelOption } from '@/utils/model/modelDisplayName';

interface TokenCountModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialText: string;
  initialFiles: UploadedFile[];
  appSettings: AppSettings;
  availableModels: ModelOption[];
  currentModelId: string;
}

export const TokenCountModal: React.FC<TokenCountModalProps> = (props) => {
  const { t } = useI18n();
  const { isOpen, onClose, availableModels } = props;

  const {
    text,
    setText,
    files,
    selectedModelId,
    tokenCount,
    videoTokenEstimate,
    isLoading,
    error,
    fileInputRef,
    handleFileChange,
    removeFile,
    clearAll,
    handleCalculateClick,
    handleModelSelect,
    setTokenCount,
    dedicatedApiKey,
    handleSaveDedicatedApiKey,
    isApiKeyConfigOpen,
    setIsApiKeyConfigOpen,
    hasDedicatedApiKey,
  } = useTokenCountLogic(props);

  const selectedModel = useMemo(
    () => resolveRegisteredModelOption(selectedModelId, availableModels),
    [availableModels, selectedModelId],
  );
  const pickerModels = useMemo(
    () =>
      selectedModel && !availableModels.includes(selectedModel) ? [...availableModels, selectedModel] : availableModels,
    [availableModels, selectedModel],
  );
  const displayModelName = selectedModel?.name ?? getModelDisplayName(selectedModelId, availableModels);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={t('tokenModalTitle')}
      contentClassName="flex max-h-[min(88dvh,calc(100dvh-1rem))] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-2xl"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/50 px-4 py-2.5 sm:px-5">
        <h2 className="text-lg font-semibold text-[var(--theme-text-primary)] flex items-center gap-2">
          <Calculator size={20} className="text-[var(--theme-text-tertiary)]" />
          {t('tokenModalTitle')}
        </h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsApiKeyConfigOpen(!isApiKeyConfigOpen)}
            className={`p-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs ${
              hasDedicatedApiKey
                ? 'text-emerald-500 hover:bg-emerald-500/10'
                : isApiKeyConfigOpen
                  ? 'text-[var(--theme-text-primary)] bg-[var(--theme-bg-tertiary)]'
                  : 'text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)]'
            }`}
            title={t('tokenModalApiKeyToggle')}
            aria-expanded={isApiKeyConfigOpen}
          >
            <KeyRound size={18} />
            {hasDedicatedApiKey && (
              <span className="hidden sm:inline font-medium text-micro">{t('tokenModalDedicatedKeyBadge')}</span>
            )}
          </button>
          <button type="button" onClick={onClose} aria-label={t('close')} className={MODAL_CLOSE_BUTTON_CLASS}>
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="relative z-10 shrink-0 space-y-1 px-4 pt-2.5 sm:px-5">
        <p className="text-xs font-semibold text-[var(--theme-text-secondary)]">{t('tokenModalModel')}</p>
        <ModelPicker
          compact
          models={pickerModels}
          selectedId={selectedModelId}
          onSelect={handleModelSelect}
          dropdownClassName="w-full"
          dropdownMaxHeight={320}
          renderTrigger={({ isOpen, onTriggerClick, selectedModel, listboxId, activeDescendantId }) => (
            <button
              type="button"
              onClick={onTriggerClick}
              className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)] px-3 py-1.5 text-sm text-[var(--theme-text-primary)] outline-none transition-colors hover:border-[var(--theme-border-focus)] focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)]"
              aria-label={`${t('tokenModalModel')} · ${displayModelName}`}
              aria-haspopup="listbox"
              aria-expanded={isOpen}
              aria-controls={isOpen ? listboxId : undefined}
              aria-activedescendant={isOpen ? activeDescendantId : undefined}
            >
              <div className="flex min-w-0 items-center gap-2.5 text-left">
                <span className="shrink-0">{getModelIcon(selectedModel)}</span>
                <span className="truncate">{displayModelName}</span>
              </div>
              <ChevronDown
                size={16}
                className={`flex-shrink-0 text-[var(--theme-text-tertiary)] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                strokeWidth={2}
              />
            </button>
          )}
        />
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pt-3 pb-4 sm:px-5">
        <TokenCountApiKeyConfig
          isOpen={isApiKeyConfigOpen}
          apiKey={dedicatedApiKey}
          onSave={handleSaveDedicatedApiKey}
          hasDedicatedKey={hasDedicatedApiKey}
        />

        <TokenCountInput
          text={text}
          onChange={(newText) => {
            setText(newText);
            setTokenCount(null);
          }}
        />

        <TokenCountFiles
          files={files}
          fileInputRef={fileInputRef}
          onFileChange={handleFileChange}
          onRemoveFile={removeFile}
        />

        {error && (
          <div className="p-3 rounded-lg bg-[var(--theme-bg-danger)]/10 border border-[var(--theme-bg-danger)]/20 text-sm text-[var(--theme-text-danger)] animate-in fade-in slide-in-from-top-1">
            {error}
          </div>
        )}
      </div>

      <TokenCountFooter
        tokenCount={tokenCount}
        videoTokenEstimate={videoTokenEstimate}
        isLoading={isLoading}
        hasContent={!!text.trim() || files.length > 0}
        onClear={clearAll}
        onCalculate={handleCalculateClick}
      />
    </Modal>
  );
};
