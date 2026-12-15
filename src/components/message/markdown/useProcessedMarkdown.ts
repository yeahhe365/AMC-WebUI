import { useMemo } from 'react';
import { stripGemmaThoughtMarkup, wrapReasoningMarkup } from '@/utils/chat/reasoning';
import { normalizePreviewableMarkdownContent, transformMarkdownTextSegments } from '@/utils/markdown';
import { normalizeEscapedMathDelimiters } from './markdownContentUtils';

interface UseProcessedMarkdownOptions {
  content: string;
  contentPreNormalized?: boolean;
  isLoading: boolean;
  hideThinkingInContext?: boolean;
  thinkingRawProcessLabel: string;
}

export const useProcessedMarkdown = ({
  content,
  contentPreNormalized = false,
  isLoading,
  hideThinkingInContext,
  thinkingRawProcessLabel,
}: UseProcessedMarkdownOptions) => {
  const processedContent = useMemo(() => {
    if (!content) return '';

    const normalizedContent = contentPreNormalized
      ? content
      : normalizePreviewableMarkdownContent(content, {
          isStreaming: isLoading,
        });
    const contentWithNormalizedMath = normalizedContent.includes('\\$')
      ? transformMarkdownTextSegments(normalizedContent, normalizeEscapedMathDelimiters)
      : normalizedContent;

    if (!contentWithNormalizedMath.includes('<')) return contentWithNormalizedMath;

    if (hideThinkingInContext) {
      return wrapReasoningMarkup(contentWithNormalizedMath, isLoading, thinkingRawProcessLabel);
    }

    return stripGemmaThoughtMarkup(contentWithNormalizedMath);
  }, [content, contentPreNormalized, hideThinkingInContext, isLoading, thinkingRawProcessLabel]);

  return { processedContent };
};
