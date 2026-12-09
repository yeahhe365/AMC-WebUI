import { getMarkdownCodeBlocks } from './markdownCodeBlocks';
import {
  getAutoPreviewType,
  getCodeBlockPreviewType,
  getPreviewMarkupType,
  getStandaloneDocumentPreviewType,
  hasStreamingMarkupFence,
  isLikelyHtml,
  isLikelyStreamingHtmlArtifact,
  type PreviewMarkupType,
} from './previewMarkupPatterns';
import { normalizePreviewableMarkdownContent } from './previewableNormalization';

export type { PreviewMarkupType };

export {
  isLikelyStreamingHtmlArtifact,
  hasStreamingMarkupFence,
  getCodeBlockPreviewType,
  getAutoPreviewType,
  getPreviewMarkupType,
  normalizePreviewableMarkdownContent,
  isLikelyHtml,
};

/**
 * Find the first complete preview target, skipping code examples nested
 * inside other fences.
 */
export const extractAutoPreviewableBlock = (
  markdownContent: string,
): { content: string; markupType: PreviewMarkupType } | null => {
  if (!markdownContent) return null;

  const codeBlocks = getMarkdownCodeBlocks(markdownContent);
  for (const block of codeBlocks) {
    const content = block.code.trim();
    if (!block.closed || !content) continue;
    const markupType = getAutoPreviewType(content, block.language);
    if (markupType) return { content, markupType };
  }

  const standaloneDocumentType = codeBlocks.length === 0 ? getStandaloneDocumentPreviewType(markdownContent) : null;
  if (standaloneDocumentType) {
    return { content: markdownContent.trim(), markupType: standaloneDocumentType };
  }

  return null;
};
