import React, { Suspense } from 'react';
import type { MarkdownRendererProps } from './MarkdownRendererCore';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';

const LazyStandardMarkdownRenderer = lazyNamedComponent(
  () => import('./StandardMarkdownRenderer'),
  'StandardMarkdownRenderer',
);

interface LazyMarkdownRendererProps extends MarkdownRendererProps {
  fallbackMode?: 'raw' | 'none';
}

export const LazyMarkdownRenderer: React.FC<LazyMarkdownRendererProps> = ({ fallbackMode = 'raw', ...props }) => {
  const fallback =
    fallbackMode === 'raw' ? (
      <div data-export-pending="true" className="whitespace-pre-wrap break-words text-[var(--theme-text-secondary)]">
        {!props.allowOpenUi && props.content}
      </div>
    ) : null;

  return (
    <Suspense fallback={fallback}>
      <LazyStandardMarkdownRenderer {...props} />
    </Suspense>
  );
};
