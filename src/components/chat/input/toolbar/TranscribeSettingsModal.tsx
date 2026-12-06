import React, { useState, useEffect } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Modal } from '@/components/shared/Modal';
import { ToggleItem } from '@/components/shared/ToggleItem';
import { Sparkles, SlidersHorizontal, Languages, X } from 'lucide-react';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { TranscribeLanguageSelector } from './TranscribeLanguageSelector';

interface TranscribeSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: string;
  systemInstruction: string;
  customVocabulary: string;
  wordTimestamps: boolean;
  speakerLabels: boolean;
  smartMode: boolean;
  outputSubtitles?: boolean;
  onSave: (settings: {
    language: string;
    systemInstruction: string;
    customVocabulary: string;
    wordTimestamps: boolean;
    speakerLabels: boolean;
    smartMode: boolean;
    outputSubtitles: boolean;
  }) => void;
}

export const TranscribeSettingsModal: React.FC<TranscribeSettingsModalProps> = ({
  isOpen,
  onClose,
  language = '',
  systemInstruction,
  customVocabulary,
  wordTimestamps,
  speakerLabels,
  smartMode,
  outputSubtitles = false,
  onSave,
}) => {
  const { t } = useI18n();
  const [draftLanguage, setDraftLanguage] = useState(language);
  const [draftInstruction, setDraftInstruction] = useState(systemInstruction);
  const [draftVocabulary, setDraftVocabulary] = useState(customVocabulary);
  const [draftWordTimestamps, setDraftWordTimestamps] = useState(wordTimestamps);
  const [draftSpeakerLabels, setDraftSpeakerLabels] = useState(speakerLabels);
  const [draftSmartMode, setDraftSmartMode] = useState(smartMode);
  const [draftOutputSubtitles, setDraftOutputSubtitles] = useState(outputSubtitles);

  useEffect(() => {
    if (isOpen) {
      setDraftLanguage(language);
      setDraftInstruction(systemInstruction);
      setDraftVocabulary(customVocabulary);
      setDraftWordTimestamps(wordTimestamps);
      setDraftSpeakerLabels(speakerLabels);
      setDraftSmartMode(smartMode);
      setDraftOutputSubtitles(outputSubtitles);
    }
  }, [
    isOpen,
    language,
    systemInstruction,
    customVocabulary,
    wordTimestamps,
    speakerLabels,
    smartMode,
    outputSubtitles,
  ]);

  const handleSmartModeChange = (enabled: boolean) => {
    setDraftSmartMode(enabled);
    if (enabled) {
      setDraftWordTimestamps(false);
      setDraftSpeakerLabels(false);
      setDraftOutputSubtitles(false);
    }
  };

  const handleWordTimestampsChange = (enabled: boolean) => {
    setDraftWordTimestamps(enabled);
    if (enabled) {
      setDraftSmartMode(false);
    }
  };

  const handleSpeakerLabelsChange = (enabled: boolean) => {
    setDraftSpeakerLabels(enabled);
    if (enabled) {
      setDraftSmartMode(false);
    }
  };

  const handleOutputSubtitlesChange = (enabled: boolean) => {
    setDraftOutputSubtitles(enabled);
    if (enabled) {
      setDraftSmartMode(false);
    }
  };

  const handleSave = () => {
    onSave({
      language: draftLanguage,
      systemInstruction: draftInstruction.trim(),
      customVocabulary: draftVocabulary.trim(),
      wordTimestamps: draftWordTimestamps,
      speakerLabels: draftSpeakerLabels,
      smartMode: draftSmartMode,
      outputSubtitles: draftOutputSubtitles,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={t('transcribeModalTitle')}
      contentClassName="flex max-h-[calc(100dvh-1rem)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-2xl sm:max-h-[calc(100dvh-2rem)]"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--theme-border-secondary)]/50 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={18} className="text-[var(--theme-text-accent)]" />
          <h3 className="text-base font-semibold text-[var(--theme-text-primary)]">{t('transcribeModalTitle')}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('close')}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
        >
          <X size={18} />
        </button>
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Languages size={14} className="text-[var(--theme-text-accent)]" />
            <label
              htmlFor="transcribe-language-selector"
              className="text-xs font-semibold text-[var(--theme-text-primary)]"
            >
              {t('transcribePrimaryLanguage')}
            </label>
          </div>
          <p className="text-xs text-[var(--theme-text-secondary)]">{t('transcribePrimaryLanguageHelp')}</p>
          <TranscribeLanguageSelector language={draftLanguage} setLanguage={setDraftLanguage} />
        </div>

        <div className="space-y-1 rounded-xl border border-[var(--theme-border-secondary)]/60 bg-[var(--theme-bg-secondary)]/30 p-2.5">
          <ToggleItem
            label={t('transcribeSubtitleMode')}
            checked={draftOutputSubtitles}
            onChange={handleOutputSubtitlesChange}
            tooltip={t('transcribeSubtitleModeHelp')}
            small
          />
          <ToggleItem
            label={t('transcribeWordTimestamps')}
            checked={draftWordTimestamps}
            onChange={handleWordTimestampsChange}
            tooltip={t('transcribeWordTimestampsHelp')}
            small
          />
          <ToggleItem
            label={t('transcribeSpeakerLabels')}
            checked={draftSpeakerLabels}
            onChange={handleSpeakerLabelsChange}
            tooltip={t('transcribeSpeakerLabelsHelp')}
            small
          />
          <ToggleItem
            label={t('transcribeSmartMode')}
            checked={draftSmartMode}
            onChange={handleSmartModeChange}
            tooltip={t('transcribeSmartModeHelp')}
            small
          />
          <p className="text-[11px] leading-relaxed text-[var(--theme-text-tertiary)] px-1 pt-1.5 border-t border-[var(--theme-border-secondary)]/40">
            {t('transcribeMutualExclusionNote')}
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="transcribe-instruction" className="text-xs font-semibold text-[var(--theme-text-primary)]">
            {t('transcribeSystemInstruction')}
          </label>
          <p className="text-xs text-[var(--theme-text-secondary)]">{t('transcribeSystemInstructionHelp')}</p>
          <textarea
            id="transcribe-instruction"
            value={draftInstruction}
            onChange={(event) => setDraftInstruction(event.target.value)}
            rows={3}
            className={`w-full p-2.5 border rounded-lg text-xs leading-relaxed min-h-[72px] resize-none ${SETTINGS_INPUT_CLASS} bg-[var(--theme-bg-input)]`}
            placeholder={t('transcribeSystemInstructionPlaceholder')}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Sparkles size={14} className="text-[var(--theme-text-accent)]" />
            <label htmlFor="transcribe-vocab" className="text-xs font-semibold text-[var(--theme-text-primary)]">
              {t('transcribeCustomVocabulary')}
            </label>
          </div>
          <p className="text-xs text-[var(--theme-text-secondary)]">{t('transcribeCustomVocabularyHelp')}</p>
          <textarea
            id="transcribe-vocab"
            value={draftVocabulary}
            onChange={(event) => setDraftVocabulary(event.target.value)}
            rows={2}
            className={`w-full p-2.5 border rounded-lg text-xs leading-relaxed min-h-[64px] resize-none ${SETTINGS_INPUT_CLASS} bg-[var(--theme-bg-input)]`}
            placeholder={t('transcribeCustomVocabularyPlaceholder')}
          />
        </div>
      </div>

      <div className="flex shrink-0 justify-end gap-2.5 border-t border-[var(--theme-border-secondary)]/50 px-4 py-2.5 sm:px-5">
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 text-xs font-medium text-[var(--theme-text-primary)] bg-[var(--theme-bg-input)] border border-[var(--theme-border-secondary)] hover:bg-[var(--theme-bg-tertiary)] rounded-lg transition-colors"
        >
          {t('cancel')}
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="px-3.5 py-1.5 text-xs font-medium text-white bg-[var(--theme-bg-accent)] hover:bg-[var(--theme-bg-accent-hover)] rounded-lg shadow-sm transition-colors"
        >
          {t('save')}
        </button>
      </div>
    </Modal>
  );
};
