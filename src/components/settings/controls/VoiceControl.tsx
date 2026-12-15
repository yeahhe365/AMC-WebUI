import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { AudioLines } from 'lucide-react';
import { AVAILABLE_TRANSCRIPTION_MODELS } from '@/constants/settingsModelOptions';
import { AVAILABLE_TTS_VOICES } from '@/constants/voiceOptions';
import { Select } from '@/components/shared/Select';

interface VoiceControlProps {
  transcriptionModelId: string;
  setTranscriptionModelId: (value: string) => void;
  ttsVoice?: string;
  setTtsVoice?: (value: string) => void;
}

export const VoiceControl: React.FC<VoiceControlProps> = ({
  transcriptionModelId,
  setTranscriptionModelId,
  ttsVoice,
  setTtsVoice,
}) => {
  const { t } = useI18n();
  return (
    <div className="divide-y divide-[var(--theme-border-secondary)]/60 [&>div]:py-3">
      <Select
        id="transcription-model-select"
        settingsItemId="models-transcription-model"
        label={t('chatBehaviorVoiceModelLabel')}
        layout="horizontal"
        helpText={t('chatBehaviorVoiceModelTooltip')}
        value={transcriptionModelId}
        onChange={(event) => setTranscriptionModelId(event.target.value)}
      >
        {AVAILABLE_TRANSCRIPTION_MODELS.map((model) => (
          <option key={model.id} value={model.id}>
            {model.name}
          </option>
        ))}
      </Select>

      {ttsVoice && setTtsVoice && (
        <Select
          id="tts-voice-select"
          settingsItemId="models-tts-voice"
          label={t('settingsTtsVoice')}
          layout="horizontal"
          value={ttsVoice}
          onChange={(event) => setTtsVoice(event.target.value)}
        >
          {AVAILABLE_TTS_VOICES.map((voice) => (
            <option key={voice.id} value={voice.id}>
              <div className="flex items-center gap-2">
                <AudioLines size={14} className="shrink-0 text-[var(--theme-text-secondary)]" />
                <span>
                  {voice.name} ({t(voice.styleKey)})
                </span>
              </div>
            </option>
          ))}
        </Select>
      )}
    </div>
  );
};
