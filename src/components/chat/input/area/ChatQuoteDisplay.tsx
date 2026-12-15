import React from 'react';
import { Quote, Trash2 } from 'lucide-react';
import { LazyMarkdownRenderer } from '@/components/message/LazyMarkdownRenderer';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';

interface ChatQuoteDisplayProps {
  quotes: string[];
  onRemoveQuote: (index: number) => void;
  themeId: string;
}

const ChatQuoteDisplayComponent: React.FC<ChatQuoteDisplayProps> = ({ quotes, onRemoveQuote, themeId }) => {
  const { t } = useI18n();

  if (!quotes || quotes.length === 0) return null;

  return (
    <div className="mb-2 flex min-w-0 max-h-[min(14rem,28dvh)] [@media(max-height:480px)]:mb-0 [@media(max-height:480px)]:max-h-14 flex-col gap-2 overflow-y-auto overscroll-contain custom-scrollbar animate-in fade-in slide-in-from-bottom-2 duration-200">
      {quotes.map((quote, index) => (
        <div
          key={index}
          className="relative flex shrink-0 items-start gap-2 rounded-xl bg-[var(--theme-bg-tertiary)]/50 py-2 pr-1 pl-4"
        >
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--theme-text-tertiary)] rounded-l-xl opacity-50"></div>
          <div className="mt-1 shrink-0 text-[var(--theme-text-tertiary)]">
            <Quote size={16} aria-hidden />
          </div>
          <div className="min-w-0 grow wrap-anywhere text-body-sm text-[var(--theme-text-secondary)]">
            {quotes.length > 1 && (
              <div className="text-xs font-bold text-[var(--theme-text-tertiary)] uppercase tracking-wider mb-1">
                {interpolate(t('quoteNumberLabel'), { number: String(index + 1) })}
              </div>
            )}
            <div className="markdown-body">
              <LazyMarkdownRenderer
                content={quote}
                isLoading={false}
                onImageClick={() => {}}
                onOpenHtmlPreview={() => {}}
                expandCodeBlocksByDefault={false}
                isMermaidRenderingEnabled={true}
                isGraphvizRenderingEnabled={false}
                themeId={themeId}
                onOpenSidePanel={() => {}}
                fallbackMode="raw"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRemoveQuote(index)}
            className={`sticky top-1 -my-1 flex size-8 shrink-0 items-center justify-center rounded-full text-[var(--theme-text-tertiary)] transition-colors hover:text-[var(--theme-text-danger)] hover:bg-[var(--theme-bg-danger)]/10 pointer-coarse:size-11 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
            aria-label={t('removeQuoteAria')}
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  );
};

export const ChatQuoteDisplay = React.memo(ChatQuoteDisplayComponent);
