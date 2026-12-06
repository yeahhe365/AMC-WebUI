import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, Repeat, Download, FileAudio } from 'lucide-react';
import type { UploadedFile } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { formatFileSize } from '@/utils/file/fileSize';
import { formatClockTime } from '@/utils/format/formatClockTime';
import { triggerDownload } from '@/utils/export/core';
import { useAudioPlayback } from '@/features/audio/useAudioPlayback';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import {
  decodeAudioWaveform,
  generateDeterministicWaveform,
  readAudioWaveformCache,
  writeAudioWaveformCache,
} from '@/utils/media/audioWaveform';

export interface AudioPreviewViewerRef {
  seekTo: (seconds: number) => void;
  togglePlay: () => void;
  currentTime: number;
  duration: number;
}

export interface AudioPreviewViewerProps {
  file: UploadedFile;
  onTimeUpdate?: (currentTime: number) => void;
}

const WAVEFORM_BAR_COUNT = 48;

export const AudioPreviewViewer = React.forwardRef<AudioPreviewViewerRef, AudioPreviewViewerProps>(
  ({ file, onTimeUpdate }, ref) => {
    const { t } = useI18n();
    const audioRef = useRef<HTMLAudioElement>(null);
    const waveformRef = useRef<HTMLDivElement>(null);

    const [waveformBars, setWaveformBars] = useState<number[]>(() => {
      return (
        readAudioWaveformCache(file.id) ?? generateDeterministicWaveform(`${file.id}:${file.name}`, WAVEFORM_BAR_COUNT)
      );
    });

    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [isLooping, setIsLooping] = useState(false);
    const [isDraggingSeek, setIsDraggingSeek] = useState(false);
    const [hoverProgress, setHoverProgress] = useState<number | null>(null);

    const { isPlaying, duration, currentTime, playbackRate, togglePlay, seekTo, toggleSpeed, audioProps } =
      useAudioPlayback({
        src: file.dataUrl,
        audioRef,
      });

    React.useImperativeHandle(
      ref,
      () => ({
        seekTo,
        togglePlay,
        currentTime,
        duration,
      }),
      [seekTo, togglePlay, currentTime, duration],
    );

    useEffect(() => {
      onTimeUpdate?.(currentTime);
    }, [currentTime, onTimeUpdate]);

    // Decode audio peaks from file dataUrl or rawFile
    useEffect(() => {
      let cancelled = false;

      const loadPeaks = async () => {
        const cached = readAudioWaveformCache(file.id);
        if (cached) {
          setWaveformBars(cached);
          return;
        }

        try {
          let blob: Blob | null = null;
          if (file.rawFile) {
            blob = file.rawFile;
          } else if (file.dataUrl) {
            const response = await fetch(file.dataUrl);
            blob = await response.blob();
          }

          if (blob && !cancelled) {
            const peaks = await decodeAudioWaveform(blob, WAVEFORM_BAR_COUNT);
            if (peaks && !cancelled) {
              writeAudioWaveformCache(file.id, peaks);
              setWaveformBars(peaks);
            }
          }
        } catch {
          // Fallback to deterministic waveform
        }
      };

      void loadPeaks();
      return () => {
        cancelled = true;
      };
    }, [file.dataUrl, file.id, file.name, file.rawFile]);

    // Handle seeking on waveform click/drag
    const calculateSeekTime = useCallback(
      (clientX: number): number => {
        if (!waveformRef.current || duration <= 0) return 0;
        const rect = waveformRef.current.getBoundingClientRect();
        const offsetX = Math.max(0, Math.min(clientX - rect.left, rect.width));
        const ratio = offsetX / rect.width;
        return ratio * duration;
      },
      [duration],
    );

    const handleWaveformClick = (event: React.MouseEvent<HTMLDivElement>) => {
      const targetTime = calculateSeekTime(event.clientX);
      seekTo(targetTime);
    };

    const handleWaveformMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
      if (!waveformRef.current || duration <= 0) return;
      const rect = waveformRef.current.getBoundingClientRect();
      const ratio = Math.max(0, Math.min((event.clientX - rect.left) / rect.width, 1));
      setHoverProgress(ratio);

      if (isDraggingSeek) {
        seekTo(ratio * duration);
      }
    };

    const handleWaveformMouseLeave = () => {
      setHoverProgress(null);
      if (isDraggingSeek) {
        setIsDraggingSeek(false);
      }
    };

    const handleSkip = (seconds: number) => {
      const nextTime = Math.max(0, Math.min(duration, currentTime + seconds));
      seekTo(nextTime);
    };

    const handleWaveformKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (duration <= 0 || event.altKey || event.ctrlKey || event.metaKey) return;
      switch (event.key) {
        case 'ArrowLeft':
        case 'ArrowDown':
          handleSkip(-5);
          break;
        case 'ArrowRight':
        case 'ArrowUp':
          handleSkip(5);
          break;
        case 'Home':
          seekTo(0);
          break;
        case 'End':
          seekTo(duration);
          break;
        default:
          return;
      }
      event.preventDefault();
    };

    const handleToggleMute = () => {
      if (audioRef.current) {
        const nextMuted = !isMuted;
        setIsMuted(nextMuted);
        audioRef.current.muted = nextMuted;
        if (!nextMuted && volume === 0) {
          setVolume(1);
          audioRef.current.volume = 1;
        }
      }
    };

    const handleVolumeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const newVol = parseFloat(event.target.value);
      setVolume(newVol);
      const muted = newVol === 0;
      setIsMuted(muted);
      if (audioRef.current) {
        audioRef.current.volume = newVol;
        audioRef.current.muted = muted;
      }
    };

    const handleToggleLoop = () => {
      const nextLoop = !isLooping;
      setIsLooping(nextLoop);
      if (audioRef.current) {
        audioRef.current.loop = nextLoop;
      }
    };

    const handleDownload = () => {
      if (file.dataUrl) {
        triggerDownload(file.dataUrl, file.name);
      }
    };

    const fileExt = useMemo(() => {
      const parts = file.name.split('.');
      return parts.length > 1 ? parts.pop()?.toUpperCase() : 'AUDIO';
    }, [file.name]);

    const currentPlayRatio = duration > 0 ? currentTime / duration : 0;

    return (
      <div className="@container/audio-player flex h-full w-full flex-col items-center overflow-y-auto overscroll-contain p-3 select-none sm:p-5 [@media(max-height:440px)]:py-2">
        <div
          className="relative my-auto flex w-full max-w-xl shrink-0 flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] p-3 shadow-2xl @sm/audio-player:gap-4 @sm/audio-player:p-5 [@media(max-height:440px)]:gap-2.5 [@media(max-height:440px)]:p-3"
          data-testid="audio-preview-shell"
        >
          <audio ref={audioRef} src={file.dataUrl} className="max-w-full hidden" {...audioProps} />

          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/80 dark:border-neutral-700/60 flex items-center justify-center text-neutral-600 dark:text-neutral-300 shadow-xs shrink-0">
              <FileAudio size={20} strokeWidth={1.8} />
            </div>

            <div className="flex-1 min-w-0">
              <h3
                className="text-sm sm:text-base font-semibold text-[var(--theme-text-primary)] truncate tracking-tight"
                title={file.name}
              >
                {file.name}
              </h3>

              <div className="flex items-center gap-2 text-[11px] text-[var(--theme-text-tertiary)] font-mono mt-0.5">
                <span className="font-semibold uppercase text-neutral-700 dark:text-neutral-300">{fileExt}</span>
                {file.size > 0 && (
                  <>
                    <span>·</span>
                    <span>{formatFileSize(file.size)}</span>
                  </>
                )}
                {file.type && (
                  <>
                    <span>·</span>
                    <span className="truncate max-w-[160px]">{file.type}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div
              ref={waveformRef}
              onClick={handleWaveformClick}
              onMouseMove={handleWaveformMouseMove}
              onMouseLeave={handleWaveformMouseLeave}
              onMouseDown={() => setIsDraggingSeek(true)}
              onMouseUp={() => setIsDraggingSeek(false)}
              onKeyDown={handleWaveformKeyDown}
              role="slider"
              tabIndex={duration > 0 ? 0 : -1}
              aria-label={t('audioPlayerSeek')}
              aria-valuemin={0}
              aria-valuemax={duration}
              aria-valuenow={currentTime}
              aria-valuetext={formatClockTime(currentTime)}
              className={`relative flex h-20 w-full cursor-pointer items-center justify-between gap-[2.5px] overflow-hidden rounded-xl border border-[var(--theme-border-secondary)]/80 bg-neutral-100/50 p-2.5 transition-colors hover:bg-neutral-100/80 dark:bg-neutral-900/50 dark:hover:bg-neutral-900/70 @sm/audio-player:h-24 @sm/audio-player:gap-[3px] [@media(max-height:440px)]:h-14 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
              title={t('audioPlayerSeek')}
            >
              <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-px bg-neutral-200/70 dark:bg-neutral-800/80 pointer-events-none" />

              {waveformBars.map((height, barIndex) => {
                const barRatio = barIndex / (waveformBars.length - 1);
                const isPlayed = barRatio <= currentPlayRatio;
                const isHovered = hoverProgress !== null && barRatio <= hoverProgress;

                return (
                  <div key={barIndex} className="flex-1 h-full flex items-center justify-center relative z-10">
                    <span
                      className={`w-full max-w-[3.5px] rounded-full transition-all duration-150 ${
                        isPlayed
                          ? 'bg-neutral-900 dark:bg-neutral-100 shadow-xs'
                          : isHovered
                            ? 'bg-neutral-400 dark:bg-neutral-500'
                            : 'bg-neutral-300/80 dark:bg-neutral-700/80'
                      }`}
                      style={{
                        height: `${Math.max(12, Math.round(height * 100))}%`,
                        minHeight: '4px',
                      }}
                    />
                  </div>
                );
              })}

              {hoverProgress !== null && duration > 0 && (
                <div
                  className="absolute top-1.5 -translate-x-1/2 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-neutral-900/90 dark:bg-neutral-100/95 text-white dark:text-neutral-950 pointer-events-none backdrop-blur-xs shadow-xs z-20"
                  style={{ left: `${hoverProgress * 100}%` }}
                >
                  {formatClockTime(hoverProgress * duration)}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs font-mono text-[var(--theme-text-secondary)] px-1">
              <span>{formatClockTime(currentTime)}</span>
              <span>{formatClockTime(duration)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 items-center gap-x-1 gap-y-1.5 border-t border-[var(--theme-border-secondary)]/50 pt-2 @lg/audio-player:grid-cols-[auto_1fr_auto] @lg/audio-player:gap-x-3">
            <div className="col-span-2 flex items-center justify-center gap-3 @lg/audio-player:col-span-1">
              <button
                type="button"
                onClick={() => handleSkip(-5)}
                className="p-2 rounded-full text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors active:scale-90"
                title={t('audioPlayerRewind5s')}
                aria-label={t('audioPlayerRewind5s')}
              >
                <RotateCcw size={18} />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                className="w-12 h-12 rounded-full bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-950 flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer"
                title={isPlaying ? t('audioPlayerPause') || 'Pause' : t('audioPlayerPlay') || 'Play'}
                aria-label={isPlaying ? t('audioPlayerPause') || 'Pause' : t('audioPlayerPlay') || 'Play'}
              >
                {isPlaying ? (
                  <Pause size={20} fill="currentColor" />
                ) : (
                  <Play size={20} fill="currentColor" className="ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSkip(5)}
                className="p-2 rounded-full text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors active:scale-90"
                title={t('audioPlayerForward5s')}
                aria-label={t('audioPlayerForward5s')}
              >
                <RotateCw size={18} />
              </button>
            </div>

            <div className="flex items-center gap-1.5 @lg/audio-player:justify-center">
              <button
                type="button"
                onClick={toggleSpeed}
                className="min-h-9 rounded-lg border border-[var(--theme-border-secondary)]/60 px-2 py-1 font-mono text-xs font-semibold text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)]"
                title={t('audioPlayerPlaybackSpeed')}
                aria-label={t('audioPlayerPlaybackSpeed')}
              >
                {playbackRate}x
              </button>
              <button
                type="button"
                onClick={handleToggleLoop}
                className={`grid size-9 place-items-center rounded-lg transition-colors ${
                  isLooping
                    ? 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)]'
                    : 'text-[var(--theme-text-tertiary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)]'
                }`}
                title={t('audioPlayerLoop')}
                aria-label={t('audioPlayerLoop')}
                aria-pressed={isLooping}
              >
                <Repeat size={16} />
              </button>
            </div>

            <div className="flex min-w-0 items-center justify-end gap-1">
              <div className="flex min-w-0 items-center gap-1">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)]"
                  title={isMuted ? t('videoUnmute') : t('videoMute')}
                  aria-label={isMuted ? t('videoUnmute') : t('videoMute')}
                >
                  {isMuted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>

                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className={`h-6 w-12 min-w-0 cursor-pointer accent-neutral-900 dark:accent-neutral-100 @sm/audio-player:w-16 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
                  title={`${t('audioPlayerVolumeSlider')}: ${Math.round((isMuted ? 0 : volume) * 100)}%`}
                  aria-label={t('audioPlayerVolumeSlider')}
                />
              </div>

              <button
                type="button"
                onClick={handleDownload}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)]"
                title={t('audioPlayerDownload')}
                aria-label={t('audioPlayerDownload')}
              >
                <Download size={17} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

AudioPreviewViewer.displayName = 'AudioPreviewViewer';
