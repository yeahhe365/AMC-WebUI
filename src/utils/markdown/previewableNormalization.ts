import { extractArtifactSegment, findBareArtifactRegion } from './bareLiveUiRegions';
import { getMarkdownCodeBlocks, type MarkdownCodeBlock } from './markdownCodeBlocks';
import {
  getPreviewMarkupType,
  HTML_STRUCTURAL_BLANK_LINE_REGEX,
  isLikelyStreamingStandaloneHtmlFragment,
  isStandaloneHtmlFragment,
  TOOL_RESULT_FRAGMENT_REGEX,
  type PreviewMarkupType,
} from './previewMarkupPatterns';

export interface NormalizePreviewableMarkdownOptions {
  isStreaming?: boolean;
}

export const fenceRetiredArtifactSource = (source: string) => fenceSource(source, 'artifact-source');

const fenceBareMarkup = (source: string, markupType: PreviewMarkupType) =>
  fenceSource(
    source,
    markupType === 'html' && /--amc-live-artifact-|data-amc-/i.test(source) ? 'artifact-source' : markupType,
  );

const fenceSource = (source: string, language: string) => {
  const longestBacktickRun = (source.match(/`{3,}/g) ?? []).reduce((longest, run) => Math.max(longest, run.length), 2);
  const fence = '`'.repeat(longestBacktickRun + 1);
  return `${fence}${language}\n${source}\n${fence}`;
};

const wrapBarePreviewableArtifact = (
  markdownContent: string,
  options: NormalizePreviewableMarkdownOptions,
  codeBlocks: MarkdownCodeBlock[],
): string => {
  if (TOOL_RESULT_FRAGMENT_REGEX.test(markdownContent.trimStart())) {
    return markdownContent;
  }

  const segment =
    codeBlocks.length === 0 ? extractArtifactSegment(markdownContent, options.isStreaming ?? false) : null;

  if (segment) {
    const fence = fenceBareMarkup(segment.html, segment.markupType);
    const suffix = segment.suffix ? `\n\n${segment.suffix}` : '';
    return `${fence}${suffix}`;
  }

  // Prose-wrapped artifacts: loop to wrap ALL bare artifact regions in the content.
  let remaining = markdownContent;
  const parts: string[] = [];

  while (remaining) {
    const region = findBareArtifactRegion(
      remaining,
      options.isStreaming ?? false,
      remaining === markdownContent ? codeBlocks : undefined,
    );
    if (!region) {
      parts.push(remaining);
      break;
    }

    const artifact = remaining.slice(region.start, region.end).trim();
    const markupType = getPreviewMarkupType(artifact) || (options.isStreaming ? 'html' : null);
    if (!markupType) {
      parts.push(remaining);
      break;
    }

    const before = remaining.slice(0, region.start).replace(/(?:\r?\n[ \t]*)+$/, '');
    if (before.trim()) {
      parts.push(before);
    }
    parts.push(fenceBareMarkup(artifact, markupType));
    remaining = remaining.slice(region.end).replace(/^(?:[ \t]*\r?\n)+/, '');
  }

  return parts.filter(Boolean).join('\n\n');
};

const normalizeStandaloneRawHtmlFragment = (markdownContent: string): string => {
  const content = markdownContent.trim();

  if (!isStandaloneHtmlFragment(content) && !isLikelyStreamingStandaloneHtmlFragment(content)) {
    return markdownContent;
  }

  return content.replace(HTML_STRUCTURAL_BLANK_LINE_REGEX, '\n');
};

export const normalizePreviewableMarkdownContent = (
  markdownContent: string,
  options: NormalizePreviewableMarkdownOptions = {},
): string => {
  // Only markup at a line start can be a standalone document or a bare region.
  // Skip the Markdown parser for comparisons and inline examples inside code.
  if (!markdownContent.includes('<') || !/^[^\S\n]*</m.test(markdownContent)) return markdownContent;

  let codeBlocks = getMarkdownCodeBlocks(markdownContent);
  // Raw HTML may contain four-space indentation after a blank line. Normalize
  // its layout before interpreting that indentation as Markdown code blocks.
  const startsWithHtml = /^(?:[ \t]*\r?\n)* {0,3}</.test(markdownContent);
  const content =
    startsWithHtml && !codeBlocks.some((block) => block.fenced)
      ? normalizeStandaloneRawHtmlFragment(markdownContent)
      : markdownContent;
  if (content !== markdownContent) codeBlocks = getMarkdownCodeBlocks(content);
  return wrapBarePreviewableArtifact(content, options, codeBlocks);
};
