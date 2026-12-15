import React, { useEffect, useState } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { RotateCcw } from 'lucide-react';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS, SMALL_ICON_BUTTON_CLASS } from '@/constants/buttonClasses';
import { loadOpenUiSystemPrompt } from '@/features/prompts/promptRegistry';
import { isOpenUiCustomPrompt } from '@/utils/live-ui/openUiProtocol';
import {
  getLiveArtifactsSystemPromptValue,
  updateLiveArtifactsSystemPromptForMode,
} from '@/utils/live-ui/liveUiPromptSettings';
import type { AppSettings } from '@/types';

const DRAFT_KEY = 'amc.openUiPromptDraft';

function readDraft(savedPrompt: string): string | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null');
    return draft?.base === savedPrompt && typeof draft.text === 'string' ? draft.text : null;
  } catch {
    return null;
  }
}

export interface LiveUiSectionProps {
  currentSettings: AppSettings;
  onUpdateSettings: (updates: Partial<AppSettings>) => void;
}

export const LiveUiSection: React.FC<LiveUiSectionProps> = ({ currentSettings, onUpdateSettings }) => {
  const { t } = useI18n();
  const [builtInPrompt, setBuiltInPrompt] = useState('');
  const liveArtifactsPromptMode = currentSettings.liveArtifactsPromptMode ?? 'inline';
  const savedPrompt = getLiveArtifactsSystemPromptValue(currentSettings, liveArtifactsPromptMode);
  const [draftPrompt, setDraftPrompt] = useState(() => readDraft(savedPrompt));
  const hasSavedText = Boolean(savedPrompt.trim());
  const displayedPrompt = draftPrompt ?? (hasSavedText ? savedPrompt : builtInPrompt);
  const hasCustomPrompt = isOpenUiCustomPrompt(savedPrompt);
  const isDraft = draftPrompt !== null || (hasSavedText && !hasCustomPrompt);
  const draftHelp = hasCustomPrompt ? 'settingsOpenUiDraftCustom' : 'settingsOpenUiDraftBuiltIn';

  useEffect(() => {
    let isStale = false;

    loadOpenUiSystemPrompt()
      .then((prompt) => {
        if (!isStale) {
          setBuiltInPrompt(prompt);
        }
      })
      .catch(() => {
        if (!isStale) {
          setBuiltInPrompt('');
        }
      });

    return () => {
      isStale = true;
    };
  }, []);

  const updatePromptForCurrentMode = (prompt: string) => {
    onUpdateSettings({
      liveArtifactsSystemPrompt: '',
      liveArtifactsSystemPrompts: updateLiveArtifactsSystemPromptForMode(
        currentSettings,
        liveArtifactsPromptMode,
        prompt,
      ),
    });
  };

  // Keep partial edits in this tab without replacing the prompt used for requests.
  const updateDraft = (text: string | null) => {
    setDraftPrompt(text);
    try {
      if (text === null) sessionStorage.removeItem(DRAFT_KEY);
      else sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ base: savedPrompt, text }));
    } catch {
      // The editor still holds the draft if session storage is unavailable.
    }
  };

  const handlePromptChange = (value: string) => {
    if (!isOpenUiCustomPrompt(value)) return updateDraft(value);
    updateDraft(null);
    updatePromptForCurrentMode(value);
  };

  const handlePromptReset = () => {
    updateDraft(null);
    if (hasSavedText) updatePromptForCurrentMode('');
  };

  return (
    <div className="space-y-2" data-settings-item="models-live-artifacts">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <label htmlFor="live-artifacts-prompt-input" className="text-sm font-medium text-[var(--theme-text-primary)]">
          {t('settingsLiveArtifactsSystemPromptLabel')}
        </label>
        <button
          id="live-artifacts-prompt-reset"
          type="button"
          aria-label={t('settingsLiveArtifactsSystemPromptReset')}
          title={t('settingsLiveArtifactsSystemPromptReset')}
          disabled={!hasSavedText && draftPrompt === null}
          onClick={handlePromptReset}
          className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} h-9 w-9 shrink-0 disabled:cursor-not-allowed disabled:opacity-45`}
        >
          <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <textarea
        id="live-artifacts-prompt-input"
        value={displayedPrompt}
        onChange={(event) => handlePromptChange(event.target.value)}
        rows={12}
        className={`custom-scrollbar block min-h-36 w-full resize-y rounded-lg border p-3 text-sm leading-relaxed focus:ring-2 aria-invalid:border-[var(--theme-text-danger)] ${SETTINGS_INPUT_CLASS}`}
        placeholder={t('settingsLiveArtifactsSystemPromptPlaceholder')}
        aria-invalid={isDraft}
        data-settings-draft={isDraft || undefined}
        aria-describedby="live-artifacts-prompt-help"
      />
      <div className="flex flex-wrap items-center gap-x-3">
        <p
          id="live-artifacts-prompt-help"
          aria-live="polite"
          className={`min-w-0 flex-auto text-xs leading-relaxed wrap-anywhere ${isDraft ? 'text-[var(--theme-text-danger)]' : 'text-[var(--theme-text-secondary)]'}`}
        >
          {t(isDraft ? draftHelp : 'settingsLiveArtifactsSystemPromptHelp')}
        </p>
        {draftPrompt !== null && (
          <button
            type="button"
            onClick={() => updateDraft(null)}
            className={`${SETTINGS_TOUCH_ICON_TARGET_CLASS} rounded px-1 text-xs text-[var(--theme-text-link)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]`}
          >
            {t('settingsOpenUiDiscardDraft')}
          </button>
        )}
      </div>
    </div>
  );
};
