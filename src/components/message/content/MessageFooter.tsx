import React from 'react';
import { Loader2, PencilLine } from 'lucide-react';
import { type ChatMessage } from '@/types';
import { PerformanceMetrics } from '@/components/message/PerformanceMetrics';
import { MessageVariantSwitcher } from './MessageVariantSwitcher';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import { useI18n } from '@/contexts/I18nContext';
import { useSettingsStore } from '@/stores/settingsStore';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';

const AudioPlayer = lazyNamedComponent(() => import('@/components/shared/AudioPlayer'), 'AudioPlayer');

export interface MessageFooterProps {
  message: ChatMessage;
  onSuggestionClick?: (suggestion: string) => void;
  onSuggestionFill?: (suggestion: string) => void;
  onSwitchVariant?: (messageId: string, targetVariantIndex: number) => void;
}

export const MessageFooter: React.FC<MessageFooterProps> = ({
  message,
  onSuggestionClick,
  onSuggestionFill,
  onSwitchVariant,
}) => {
  const { t } = useI18n();
  const showTokenStats = useSettingsStore((state) => state.appSettings.showMessageTokenStats ?? true);
  const { audioSrc, audioAutoplay, suggestions, isGeneratingSuggestions, role, generationStartTime } = message;

  const showVariants = Boolean(message.variants && message.variants.length > 1 && !message.isLoading);
  const showMetrics =
    showTokenStats &&
    (role === 'model' ||
      (role === 'error' && generationStartTime) ||
      (role === 'user' && Boolean(message.promptTokens || message.totalTokens)));

  return (
    <>
      {audioSrc && (
        <div className="mt-2 animate-in fade-in slide-in-from-bottom-1 duration-300">
          <React.Suspense fallback={<Loader2 className="animate-spin" aria-label={t('loading')} />}>
            <AudioPlayer src={audioSrc} autoPlay={audioAutoplay ?? false} />
          </React.Suspense>
        </div>
      )}

      {(showVariants || showMetrics) && (
        <div
          data-testid="message-bottom-bar"
          className={`mt-2 pt-0.5 flex items-center ${showVariants ? 'justify-between' : 'justify-end'} flex-wrap gap-x-3 gap-y-1 empty:hidden`}
        >
          {showVariants && <MessageVariantSwitcher message={message} onSwitchVariant={onSwitchVariant} />}
          {showMetrics && <PerformanceMetrics message={message} hideTimer={message.isLoading} />}
        </div>
      )}

      {suggestions && suggestions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 animate-in fade-in slide-in-from-bottom-1 duration-300">
          {suggestions.map((suggestion, index) => (
            <div
              key={index}
              className="flex min-w-0 max-w-full max-sm:grow rounded-xl border border-[var(--theme-border-secondary)] text-[var(--theme-text-secondary)] has-disabled:opacity-50"
            >
              <button
                type="button"
                disabled={!onSuggestionClick}
                onClick={() => onSuggestionClick?.(suggestion)}
                className={`min-w-0 grow rounded-xl not-last:rounded-r-none px-2.5 py-2 text-left text-sm max-[360px]:px-2 max-[360px]:text-xs sm:px-3 transition-colors enabled:hover:bg-[var(--theme-bg-tertiary)] enabled:hover:text-[var(--theme-text-link)] pointer-coarse:min-h-11 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
              >
                <span className="line-clamp-2 wrap-anywhere text-balance">{suggestion}</span>
              </button>
              {onSuggestionFill && (
                <button
                  type="button"
                  disabled={!onSuggestionClick}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSuggestionFill(suggestion);
                  }}
                  className={`flex w-9 shrink-0 items-center justify-center rounded-r-xl border-l border-[var(--theme-border-secondary)] text-[var(--theme-text-tertiary)] transition-colors enabled:hover:bg-[var(--theme-bg-tertiary)] enabled:hover:text-[var(--theme-text-link)] pointer-coarse:w-11 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
                  aria-label={t('suggestionFillInput')}
                  aria-description={suggestion}
                  title={t('suggestionFillInput')}
                >
                  <PencilLine size={15} aria-hidden />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {isGeneratingSuggestions && (
        <div className="mt-3 flex items-center gap-2 text-xs text-[var(--theme-text-tertiary)] animate-pulse opacity-70 px-1">
          <Loader2 size={12} className="animate-spin" strokeWidth={1.5} />
          <span>{t('generatingSuggestions')}</span>
        </div>
      )}
    </>
  );
};
