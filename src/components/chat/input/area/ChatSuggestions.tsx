import React from 'react';
import { useHorizontalScroll } from '@/hooks/ui/useHorizontalScroll';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SUGGESTIONS_KEYS } from '@/constants/welcomeSuggestions';
import { SUGGESTION_CHIP_ACTIVE_CLASS, SUGGESTION_CHIP_CLASS } from '@/constants/designTokens';
import { FOCUS_VISIBLE_RING_BASE_CLASS } from '@/constants/focusClasses';
import { SuggestionIcon } from './SuggestionIcon';
import { NavChip } from './NavChip';
import { type translations } from '@/i18n/translations';
import { focusChatInput } from '@/utils/chat-input/focus';
import type { collectSessionMediaFiles } from '@/utils/media-nav/sessionMediaFiles';
import type { TaskSuggestionMode } from '@/types';
import styles from './ChatSuggestions.module.css';

/** Scroll-arrow chrome shared by both directions. */
const SUGGESTION_SCROLL_ARROW_CLASSES = `
  absolute top-[calc(50%-2px)] z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full
  border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)]
  shadow-sm transition-opacity duration-200
  ${FOCUS_VISIBLE_RING_BASE_CLASS} ${styles.scrollArrow}`;

/** Trailing state dot — separates toggle chips (导航/BBox/Guide) from one-shot actions. */
const SuggestionToggleDot = () => (
  <span aria-hidden="true" className="h-1 w-1 flex-shrink-0 rounded-full bg-current opacity-50" />
);

interface ChatSuggestionsProps {
  show: boolean;
  isSessionEmpty?: boolean;
  showMediaControls?: boolean;
  inline?: boolean;
  media?: ReturnType<typeof collectSessionMediaFiles>;
  onSuggestionClick?: (suggestion: string) => void;
  onOrganizeInfoClick?: (suggestion: string) => void;
  activeTaskSuggestion?: TaskSuggestionMode | null;
  onToggleTaskSuggestion?: (mode: TaskSuggestionMode) => void;
  onToggleBBox?: () => void;
  isBBoxModeActive?: boolean;
  onToggleGuide?: () => void;
  isGuideModeActive?: boolean;
  onToggleImageNav?: () => void;
  isImageNavEnabled?: boolean;
  onTogglePdfNav?: () => void;
  isPdfNavEnabled?: boolean;
  onToggleVideoNav?: () => void;
  isVideoNavEnabled?: boolean;
  onToggleAudioNav?: () => void;
  isAudioNavEnabled?: boolean;
  isFullscreen: boolean;
  isLiveArtifactsPromptActive?: boolean;
  onToggleLiveArtifactsPrompt?: () => void;
}

const ChatSuggestionsComponent: React.FC<ChatSuggestionsProps> = ({
  show,
  isSessionEmpty = true,
  showMediaControls = true,
  inline = false,
  media,
  onSuggestionClick,
  onOrganizeInfoClick,
  activeTaskSuggestion,
  onToggleTaskSuggestion,
  onToggleBBox,
  isBBoxModeActive,
  onToggleGuide,
  isGuideModeActive,
  onToggleImageNav,
  isImageNavEnabled,
  onTogglePdfNav,
  isPdfNavEnabled,
  onToggleVideoNav,
  isVideoNavEnabled,
  onToggleAudioNav,
  isAudioNavEnabled,
  isFullscreen,
  isLiveArtifactsPromptActive,
  onToggleLiveArtifactsPrompt,
}) => {
  const { t } = useI18n();
  const {
    scrollRef: suggestionsRef,
    checkScroll,
    fadeClass,
    canScrollLeft,
    canScrollRight,
  } = useHorizontalScroll(show && !isFullscreen);

  const handleScroll = (direction: 'left' | 'right') => {
    if (suggestionsRef.current) {
      const scrollAmount = suggestionsRef.current.clientWidth * 0.6;
      suggestionsRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
      });
    }
  };

  if (!show || isFullscreen) return null;

  const related: Partial<Record<TaskSuggestionMode, boolean>> = {
    ocr: Boolean(media?.images.length),
    summarize: Boolean(media?.pdfs.length),
    asr: Boolean(media?.audios.length),
    srt: Boolean(media?.videos.length),
  };
  const priority = (id: (typeof SUGGESTIONS_KEYS)[number]['id']) => {
    if (id === 'organize') return 0;
    if (related[id]) return 1;
    return 2;
  };
  const displayedSuggestions = SUGGESTIONS_KEYS.filter(
    ({ id }) => isSessionEmpty || id === activeTaskSuggestion || priority(id) < 2,
  ).sort((a, b) => priority(a.id) - priority(b.id));

  return (
    <div
      className={`relative ${
        inline ? 'min-w-24 flex-1 @max-[28rem]/composer:order-first @max-[28rem]/composer:basis-full' : 'mb-1.5 sm:mb-2'
      } ${styles.suggestions}`}
    >
      <div
        data-horizontal-scroll=""
        ref={suggestionsRef}
        onScroll={checkScroll}
        className={`flex gap-2 overflow-x-auto overscroll-x-contain ${inline ? '' : 'pb-1'} px-1 no-scrollbar scroll-smooth motion-reduce:scroll-auto ${fadeClass}`}
      >
        {displayedSuggestions.map((suggestion) => {
          const isOrganize = suggestion.specialAction === 'organize';
          const taskMode = suggestion.taskMode;
          const isChipActive = isOrganize
            ? Boolean(isLiveArtifactsPromptActive)
            : taskMode
              ? activeTaskSuggestion === taskMode
              : false;
          const chipLabel = t(suggestion.titleKey as keyof typeof translations);
          const chipTitle = isOrganize
            ? isLiveArtifactsPromptActive
              ? t(suggestion.tooltipActiveKey as keyof typeof translations)
              : t(suggestion.tooltipInactiveKey as keyof typeof translations)
            : taskMode
              ? isChipActive
                ? t(suggestion.tooltipActiveKey as keyof typeof translations)
                : t(suggestion.tooltipInactiveKey as keyof typeof translations)
              : chipLabel;

          const ariaPressed = isOrganize
            ? isLiveArtifactsPromptActive !== undefined
              ? Boolean(isLiveArtifactsPromptActive)
              : undefined
            : taskMode && (activeTaskSuggestion !== undefined || onToggleTaskSuggestion !== undefined)
              ? Boolean(isChipActive)
              : undefined;

          return (
            <React.Fragment key={suggestion.id}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  if (isOrganize) {
                    if (onToggleLiveArtifactsPrompt) {
                      onToggleLiveArtifactsPrompt();
                    } else if (onOrganizeInfoClick) {
                      const text = t(suggestion.descKey as keyof typeof translations);
                      onOrganizeInfoClick(text);
                    }
                  } else if (taskMode && onToggleTaskSuggestion) {
                    onToggleTaskSuggestion(taskMode);
                  } else if (onSuggestionClick) {
                    const text = t(suggestion.descKey as keyof typeof translations);
                    onSuggestionClick(text);
                  }
                  focusChatInput(0, { caret: 'end', retries: 4 });
                }}
                className={isChipActive ? SUGGESTION_CHIP_ACTIVE_CLASS : SUGGESTION_CHIP_CLASS}
                aria-label={chipTitle}
                aria-pressed={ariaPressed}
                title={chipTitle}
                data-testid={isOrganize ? 'organize-info-chip' : `suggestion-chip-${suggestion.id}`}
              >
                <SuggestionIcon iconName={suggestion.icon} />
                <span>{chipLabel}</span>
              </button>

              {isOrganize && (
                <>
                  {onToggleImageNav ? (
                    <NavChip
                      iconName="MousePointer2"
                      labelKey="imageNavChipLabel"
                      missingHintKey="imageNavNoImageHint"
                      hasMedia={Boolean(media?.images.length)}
                      isEnabled={!!isImageNavEnabled}
                      onToggle={onToggleImageNav}
                      testId="image-nav-chip"
                    />
                  ) : (
                    <>
                      {showMediaControls && onToggleBBox && (
                        <button
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            onToggleBBox();
                            focusChatInput(0, { caret: 'end', retries: 4 });
                          }}
                          className={isBBoxModeActive ? SUGGESTION_CHIP_ACTIVE_CLASS : SUGGESTION_CHIP_CLASS}
                          aria-label={t('bboxButtonTitle')}
                          aria-pressed={!!isBBoxModeActive}
                          title={t('bboxButtonTitle')}
                        >
                          <SuggestionIcon iconName="BoxSelect" />
                          <span>{t('bboxButtonShort')}</span>
                          <SuggestionToggleDot />
                        </button>
                      )}
                      {showMediaControls && onToggleGuide && (
                        <button
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            onToggleGuide();
                            focusChatInput(0, { caret: 'end', retries: 4 });
                          }}
                          className={isGuideModeActive ? SUGGESTION_CHIP_ACTIVE_CLASS : SUGGESTION_CHIP_CLASS}
                          aria-label={t('guideButtonTitle')}
                          aria-pressed={!!isGuideModeActive}
                          title={t('guideButtonTitle')}
                        >
                          <SuggestionIcon iconName="MousePointer2" />
                          <span>{t('guideButtonShort')}</span>
                          <SuggestionToggleDot />
                        </button>
                      )}
                    </>
                  )}
                  {onTogglePdfNav && (
                    <NavChip
                      iconName="Pdf"
                      labelKey="pdfNavLabel"
                      missingHintKey="pdfNavNoPdfHint"
                      hasMedia={Boolean(media?.pdfs.length)}
                      isEnabled={!!isPdfNavEnabled}
                      onToggle={onTogglePdfNav}
                      testId="pdf-nav-chip"
                    />
                  )}
                  {onToggleVideoNav && (
                    <NavChip
                      iconName="Clapperboard"
                      labelKey="videoNavChipLabel"
                      missingHintKey="videoNavNoVideoHint"
                      hasMedia={Boolean(media?.videos.length)}
                      isEnabled={!!isVideoNavEnabled}
                      onToggle={onToggleVideoNav}
                      testId="video-nav-chip"
                    />
                  )}
                  {onToggleAudioNav && (
                    <NavChip
                      iconName="AudioLines"
                      labelKey="audioNavChipLabel"
                      missingHintKey="audioNavNoAudioHint"
                      hasMedia={Boolean(media?.audios.length)}
                      isEnabled={!!isAudioNavEnabled}
                      onToggle={onToggleAudioNav}
                      testId="audio-nav-chip"
                    />
                  )}
                </>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {canScrollLeft && (
        <button
          type="button"
          onClick={() => handleScroll('left')}
          className={`${SUGGESTION_SCROLL_ARROW_CLASSES} left-0`}
          aria-label={t('suggestionsScrollLeft')}
        >
          <ChevronLeft size={16} strokeWidth={2} />
        </button>
      )}
      {canScrollRight && (
        <button
          type="button"
          onClick={() => handleScroll('right')}
          className={`${SUGGESTION_SCROLL_ARROW_CLASSES} right-0`}
          aria-label={t('suggestionsScrollRight')}
        >
          <ChevronRight size={16} strokeWidth={2} />
        </button>
      )}
    </div>
  );
};

export const ChatSuggestions = React.memo(ChatSuggestionsComponent);
