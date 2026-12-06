import React from 'react';

/**
 * Escape regex special characters so user search queries can be safely passed to RegExp.
 */
function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface SearchHighlightProps {
  text: string;
  query: string;
  className?: string;
  highlightClassName?: string;
}

/**
 * Renders text with matching query portions highlighted using <mark>.
 */
export const SearchHighlight: React.FC<SearchHighlightProps> = ({
  text,
  query,
  className = '',
  highlightClassName = 'bg-[var(--theme-bg-accent)]/25 text-[var(--theme-text-primary)] font-semibold rounded px-0.5',
}) => {
  const trimmedQuery = query.trim();
  if (!trimmedQuery || !text) {
    return <span className={className}>{text}</span>;
  }

  const escaped = escapeRegExp(trimmedQuery);
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);

  return (
    <span className={className}>
      {parts.map((part, index) => {
        if (part.toLowerCase() === trimmedQuery.toLowerCase()) {
          return (
            <mark key={index} className={highlightClassName}>
              {part}
            </mark>
          );
        }
        return <React.Fragment key={index}>{part}</React.Fragment>;
      })}
    </span>
  );
};
