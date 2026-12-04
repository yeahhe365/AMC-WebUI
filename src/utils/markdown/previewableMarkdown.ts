import { getMarkdownCodeBlocks } from './markdownCodeBlocks';
import {
  getAutoPreviewType,
  getCodeBlockPreviewType,
  getPreviewMarkupType,
  getStandaloneDocumentPreviewType,
  hasStreamingLiveArtifactFence,
  isLikelyHtml,
  isLikelyStreamingHtmlArtifact,
  isLikelyStreamingLiveArtifactInteractionJson,
  isLiveArtifactInteractionLanguage,
  isLiveArtifactLanguage,
  LIVE_ARTIFACT_HTML_LANGUAGE,
  LIVE_ARTIFACT_INTERACTION_LANGUAGE,
  type PreviewMarkupType,
} from './previewMarkupPatterns';
import { normalizePreviewableMarkdownContent } from './previewableNormalization';

export type { PreviewMarkupType };

export {
  LIVE_ARTIFACT_HTML_LANGUAGE,
  LIVE_ARTIFACT_INTERACTION_LANGUAGE,
  isLiveArtifactLanguage,
  isLiveArtifactInteractionLanguage,
  isLikelyStreamingHtmlArtifact,
  isLikelyStreamingLiveArtifactInteractionJson,
  hasStreamingLiveArtifactFence,
  getCodeBlockPreviewType,
  getAutoPreviewType,
  getPreviewMarkupType,
  normalizePreviewableMarkdownContent,
  isLikelyHtml,
};

/**
 * Find the first complete preview target, skipping code examples nested
 * inside other fences and HTML already displayed by LiveUI.
 */
export const extractAutoPreviewableBlock = (
  markdownContent: string,
  liveArtifactsMode = false,
): { content: string; markupType: PreviewMarkupType } | null => {
  if (!markdownContent) return null;

  const codeBlocks = getMarkdownCodeBlocks(markdownContent);
  for (const block of codeBlocks) {
    const content = block.code.trim();
    if (!block.closed || !content) continue;
    const markupType = getAutoPreviewType(content, block.language);
    const isInlineHtml =
      liveArtifactsMode && markupType === 'html' && block.language && getPreviewMarkupType(content) === 'html';
    if (markupType && !isInlineHtml) return { content, markupType };
  }

  const standaloneDocumentType = codeBlocks.length === 0 ? getStandaloneDocumentPreviewType(markdownContent) : null;
  if (standaloneDocumentType) {
    return { content: markdownContent.trim(), markupType: standaloneDocumentType };
  }

  return null;
};
