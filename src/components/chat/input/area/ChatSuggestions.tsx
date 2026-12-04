import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SUGGESTIONS_KEYS } from '@/constants/welcomeSuggestions';
import { SUGGESTION_CHIP_ACTIVE_CLASS, SUGGESTION_CHIP_CLASS } from '@/constants/designTokens';
import { FOCUS_VISIBLE_RING_BASE_CLASS } from '@/constants/focusClasses';
import { SuggestionIcon } from './SuggestionIcon';
import { NavChip } from './NavChip';
import { type translations } from '@/i18n/translations';
import { focusChatInput } from '@/utils/chat-input/focus';
import type { TaskSuggestionMode } from '@/types';

/** Scroll-arrow chrome shared by both directions. */
const SUGGESTION_SCROLL_ARROW_CLASSES = `
  absolute top-[calc(50%-2px)] z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full
  border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)]
  shadow-sm transition-opacity duration-200 pointer-coarse:size-9
  sm:[@media(hover:hover)_and_(pointer:fine)]:pointer-events-none sm:[@media(hover:hover)_and_(pointer:fine)]:opacity-0
  group-hover/suggestions:opacity-100 group-hover/suggestions:pointer-events-auto
  focus-visible:opacity-100 focus-visible:pointer-events-auto ${FOCUS_VISIBLE_RING_BASE_CLASS}`;

/** Trailing state dot — separates toggle chips (导航/BBox/Guide) from one-shot actions. */
const SuggestionToggleDot = () => (
  <span aria-hidden="true" className="h-1 w-1 flex-shrink-0 rounded-full bg-current opacity-50" />
);

/**
 * Directional edge fade — only the side that actually hides chips fades, so a
 * clipped chip reads as "scrollable" instead of "broken". Correct at both
 * scroll extremes, unlike the old static always-both-sides mask.
 */
const suggestionFadeClass = (fadeLeft: boolean, fadeRight: boolean): string => {
  if (fadeLeft && fadeRight) return 'fade-mask-x-both';
  if (fadeLeft) return 'fade-mask-x-l';
  if (fadeRight) return 'fade-mask-x-r';
  return '';
};

interface ChatSuggestionsProps {
  show: boolean;
  isSessionEmpty?: boolean;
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
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);

  const checkScroll = useCallback(() => {
    if (suggestionsRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = suggestionsRef.current;
      setShowLeftArrow(scrollLeft > 1);
      setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 1);
    }
  }, []);

  // The set of chips and their labels can change without resizing the row.
  useEffect(checkScroll);

  useEffect(() => {
    const row = suggestionsRef.current;
    if (!row) return;
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(checkScroll);
      observer.observe(row);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, [checkScroll, show, isFullscreen]);

  const handleScroll = (direction: 'left' | 'right') => {
    if (suggestionsRef.current) {
      const scrollAmount = suggestionsRef.current.clientWidth * 0.6;
      suggestionsRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
      });
    }
  };

  if (!show || isFullscreen) return null;

  const displayedSuggestions = isSessionEmpty
    ? SUGGESTIONS_KEYS
    : SUGGESTIONS_KEYS.filter((suggestion) => suggestion.specialAction === 'organize');

  return (
    <div className="relative group/suggestions mb-1.5 sm:mb-2">
      <div
        ref={suggestionsRef}
        onScroll={checkScroll}
        className={`flex gap-2 overflow-x-auto pb-1 px-1 no-scrollbar scroll-smooth motion-reduce:scroll-auto ${suggestionFadeClass(showLeftArrow, showRightArrow)}`}
      >
        {displayedSuggestions.map((suggestion, index) => {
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
            <React.Fragment key={index}>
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

              {suggestion.specialAction === 'organize' && (
                <>
                  {onToggleImageNav ? (
                    <NavChip
                      iconName="MousePointer2"
                      labelKey="imageNavChipLabel"
                      missingHintKey="imageNavNoImageHint"
                      mediaKind="image"
                      isEnabled={!!isImageNavEnabled}
                      onToggle={onToggleImageNav}
                      testId="image-nav-chip"
                    />
                  ) : (
                    <>
                      {onToggleBBox && (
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
                      {onToggleGuide && (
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
                      mediaKind="pdf"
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
                      mediaKind="video"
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
                      mediaKind="audio"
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

      {showLeftArrow && (
        <button
          type="button"
          onClick={() => handleScroll('left')}
          className={`${SUGGESTION_SCROLL_ARROW_CLASSES} left-0`}
          aria-label={t('suggestionsScrollLeft')}
        >
          <ChevronLeft size={16} strokeWidth={2} />
        </button>
      )}
      {showRightArrow && (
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
