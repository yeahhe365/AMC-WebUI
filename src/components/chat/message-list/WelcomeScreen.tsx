import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { EASTER_EGG_QUOTES, getEasterEggTypingDelay } from './welcomeEasterEgg';

const WelcomeEasterEggText: React.FC<{ text: string }> = ({ text }) => {
  const unusedQuotesRef = useRef<readonly string[]>(EASTER_EGG_QUOTES);
  const [activeQuote, setActiveQuote] = useState<{ sourceText: string; quote: string | null; typedText: string }>({
    sourceText: text,
    quote: null,
    typedText: '',
  });
  const isShowingCurrentQuote = activeQuote.sourceText === text && activeQuote.quote;
  const displayedText = isShowingCurrentQuote ? activeQuote.typedText : text;
  const accessibleText = isShowingCurrentQuote ? activeQuote.quote! : text;

  useEffect(() => {
    if (!isShowingCurrentQuote || activeQuote.typedText.length >= activeQuote.quote!.length) {
      return undefined;
    }

    const delay = getEasterEggTypingDelay(activeQuote.quote!, activeQuote.typedText.length);

    const timeout = setTimeout(() => {
      setActiveQuote((prev) => {
        if (prev.sourceText !== text || prev.quote !== activeQuote.quote) {
          return prev;
        }

        return {
          ...prev,
          typedText: prev.quote!.slice(0, prev.typedText.length + 1),
        };
      });
    }, delay);

    return () => clearTimeout(timeout);
  }, [activeQuote.quote, activeQuote.typedText, isShowingCurrentQuote, text]);

  const showNextQuote = () => {
    let unusedQuotes = activeQuote.sourceText === text ? unusedQuotesRef.current : EASTER_EGG_QUOTES;

    if (unusedQuotes.length === 0) {
      unusedQuotes = EASTER_EGG_QUOTES.filter((quoteItem) => quoteItem !== activeQuote.quote);
    }

    const randomIndex = Math.floor(Math.random() * unusedQuotes.length);
    const nextQuote = unusedQuotes[randomIndex];
    unusedQuotesRef.current = unusedQuotes.filter((_, index) => index !== randomIndex);
    setActiveQuote({ sourceText: text, quote: nextQuote, typedText: '' });
  };

  const handleClick = () => {
    showNextQuote();
  };

  return (
    <button
      type="button"
      aria-label={accessibleText}
      aria-live="polite"
      className={`flex w-full h-full items-center justify-center min-h-[1.5em] appearance-none border-0 bg-transparent p-0 text-inherit tracking-tight select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--theme-bg-primary)] rounded-md ${
        isShowingCurrentQuote ? 'font-mono' : 'font-sans'
      }`}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          showNextQuote();
        }
      }}
    >
      {displayedText}
      {isShowingCurrentQuote && activeQuote.typedText.length < activeQuote.quote!.length && (
        <span className="inline-block w-[0.6em] h-[1em] bg-[var(--theme-text-primary)] ml-1 align-text-bottom animate-cursor-blink" />
      )}
    </button>
  );
};

export const WelcomeScreen: React.FC = () => {
  const { t } = useI18n();
  return (
    <div data-welcome-greeting="" className="mb-5 px-4 text-center sm:mb-7">
      <h1 className="welcome-message-animate text-[1.65rem] font-medium leading-tight tracking-tight text-[var(--theme-text-primary)] sm:text-4xl">
        <WelcomeEasterEggText text={t('welcomeGreeting')} />
      </h1>
    </div>
  );
};
