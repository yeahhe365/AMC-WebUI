import { probeMediaDuration } from '@/utils/media/mediaDuration';
import { DEFAULT_TRANSCRIPTION_MODEL_ID } from '@/constants/modelConfiguration';
import { interpolate } from '@/i18n/interpolate';
import type { Translator } from '@/i18n/translations';
import { normalizeModelId } from '@/utils/model/modelId';

/**
 * Best-effort audio duration probe via a detached <audio> element.
 * Returns null when the duration cannot be determined (unsupported codec,
 * missing metadata, non-browser environment) so callers can skip guards
 * instead of blocking the pipeline.
 */
export const getAudioDurationSeconds = (file: File | Blob): Promise<number | null> => probeMediaDuration('audio', file);

export function enforceTranscriptionDurationLimit(
  durationSeconds: number | null,
  modelId: string,
  options: { wordTimestamps?: boolean; speakerLabels?: boolean },
  t: Translator,
) {
  if (durationSeconds === null) return;

  const maxMinutes =
    normalizeModelId(modelId) === DEFAULT_TRANSCRIPTION_MODEL_ID
      ? options.speakerLabels
        ? 15
        : 8 * 60
      : options.wordTimestamps || options.speakerLabels
        ? 30
        : 60;

  if (durationSeconds > maxMinutes * 60) {
    throw new Error(interpolate(t('messageSenderTranscribeDurationExceeded'), { minutes: maxMinutes }));
  }
}
