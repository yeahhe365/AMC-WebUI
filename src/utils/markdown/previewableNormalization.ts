import { extractArtifactSegment, findBareArtifactRegion } from './bareLiveUiRegions';
import { getMarkdownCodeBlocks, type MarkdownCodeBlock } from './markdownCodeBlocks';
import {
  getPreviewMarkupType,
  HTML_STRUCTURAL_BLANK_LINE_REGEX,
  isLikelyLiveArtifactInteractionJson,
  isLikelyStreamingLiveArtifactInteractionJson,
  isLikelyStreamingStandaloneHtmlFragment,
  isStandaloneHtmlFragment,
  LIVE_ARTIFACT_HTML_LANGUAGE,
  LIVE_ARTIFACT_INTERACTION_LANGUAGE,
  MISLABELED_HTML_FRAGMENT_LANGUAGES,
  normalizeLanguage,
  shouldUnwrapMislabeledHtmlFence,
  TOOL_RESULT_FRAGMENT_REGEX,
  type PreviewMarkupType,
} from './previewMarkupPatterns';

export interface NormalizePreviewableMarkdownOptions {
  isStreaming?: boolean;
  liveArtifactsMode?: boolean;
  /** Allow LiveUI to recover fenced HTML that the model labeled as a text or CSS example. */
  unwrapMislabeledHtmlBlocks?: boolean;
}

const fenceBareMarkup = (source: string, markupType: PreviewMarkupType, liveArtifactsMode = false) => {
  const language = liveArtifactsMode && markupType === 'html' ? LIVE_ARTIFACT_HTML_LANGUAGE : markupType;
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
    const fence = fenceBareMarkup(segment.html, segment.markupType, options.liveArtifactsMode);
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
    parts.push(fenceBareMarkup(artifact, markupType, options.liveArtifactsMode));
    remaining = remaining.slice(region.end).replace(/^(?:[ \t]*\r?\n)+/, '');
  }

  return parts.filter(Boolean).join('\n\n');
};

const wrapBareLiveArtifactInteraction = (
  markdownContent: string,
  options: NormalizePreviewableMarkdownOptions = {},
): string => {
  const content = markdownContent.replace(/^(?:[ \t]*\r?\n)+/, '').trimEnd();
  if (/^(?: {4}| {0,3}\t)/.test(content)) return markdownContent;

  if (
    !isLikelyLiveArtifactInteractionJson(content) &&
    !(options.isStreaming && isLikelyStreamingLiveArtifactInteractionJson(content))
  ) {
    return markdownContent;
  }

  return `\`\`\`${LIVE_ARTIFACT_INTERACTION_LANGUAGE}\n${content.trimStart()}\n\`\`\``;
};

const restoreMislabeledLiveArtifacts = (markdownContent: string, codeBlocks: MarkdownCodeBlock[]): string => {
  let content = markdownContent;
  for (const block of codeBlocks.toReversed()) {
    if (!block.topLevel || !MISLABELED_HTML_FRAGMENT_LANGUAGES.has(normalizeLanguage(block.language))) continue;
    const html = block.code.trim();
    if (!shouldUnwrapMislabeledHtmlFence(html)) continue;

    const source = content.slice(block.start, block.end);
    const restored = source.replace(/^(`{3,}|~{3,})[ \t]*\S+/, `$1${LIVE_ARTIFACT_HTML_LANGUAGE}`);
    content = content.slice(0, block.start) + restored + content.slice(block.end);
  }
  return content;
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
  if (!markdownContent.includes('<')) return wrapBareLiveArtifactInteraction(markdownContent, options);

  let codeBlocks = getMarkdownCodeBlocks(markdownContent);
  // Raw HTML may contain four-space indentation after a blank line. Normalize
  // its layout before interpreting that indentation as Markdown code blocks.
  const startsWithHtml = /^(?:[ \t]*\r?\n)* {0,3}</.test(markdownContent);
  const content =
    startsWithHtml && !codeBlocks.some((block) => block.fenced)
      ? normalizeStandaloneRawHtmlFragment(markdownContent)
      : markdownContent;
  if (content !== markdownContent) codeBlocks = getMarkdownCodeBlocks(content);
  const wrapped = wrapBarePreviewableArtifact(content, options, codeBlocks);
  const normalized =
    options.liveArtifactsMode && options.unwrapMislabeledHtmlBlocks !== false
      ? restoreMislabeledLiveArtifacts(wrapped, wrapped === content ? codeBlocks : getMarkdownCodeBlocks(wrapped))
      : wrapped;
  return wrapBareLiveArtifactInteraction(normalized, options);
};
