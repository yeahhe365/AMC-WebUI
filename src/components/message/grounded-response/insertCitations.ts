import { getGroundingChunkSource } from '@/utils/groundingMetadata';
import { OPEN_UI_FENCE_LANGUAGE } from '@/utils/live-ui/openUiProtocol';
import { getMarkdownCodeBlocks } from '@/utils/markdown/markdownCodeBlocks';
import { isGroundingMetadataLike } from './groundingSources';

export const insertCitations = (text: string, metadata: unknown, allowOpenUi = false): string => {
  if (!isGroundingMetadataLike(metadata) || !metadata.groundingSupports) {
    return text;
  }

  // Do not sanitize text here.
  // The indices in metadata.groundingSupports are byte offsets based on the RAW text returned by the API.
  // Combine grounding chunks and citations into a single indexed array.
  const sources = [
    ...(metadata.groundingChunks?.map((chunk) => getGroundingChunkSource(chunk)) || []),
    ...(metadata.citations || []),
  ].filter(Boolean);

  if (sources.length === 0) return text;
  const openUiBlocks =
    allowOpenUi && text.toLowerCase().includes(OPEN_UI_FENCE_LANGUAGE)
      ? getMarkdownCodeBlocks(text).filter(({ language }) => language.toLowerCase() === OPEN_UI_FENCE_LANGUAGE)
      : [];

  const encodedText = new TextEncoder().encode(text);
  const toCharIndex = (byteIndex: number) => {
    // Decode bytes up to byteIndex to find the corresponding character index in the JS string.
    return new TextDecoder().decode(encodedText.slice(0, byteIndex)).length;
  };

  const sortedSupports = [...metadata.groundingSupports].sort(
    (supportA, supportB) => (supportB.segment?.endIndex || 0) - (supportA.segment?.endIndex || 0),
  );

  let contentWithCitations = text;
  for (const support of sortedSupports) {
    const byteEndIndex = support.segment?.endIndex;
    if (typeof byteEndIndex !== 'number') continue;

    const charEndIndex = toCharIndex(byteEndIndex);
    // Keep the generated program intact. Its sources are still listed below the reply.
    if (openUiBlocks.some(({ start, end }) => charEndIndex >= start && charEndIndex <= end)) continue;
    const chunkIndices = support.groundingChunkIndices || [];

    const citationLinksHtml = chunkIndices
      .map((chunkIndex: number) => {
        if (chunkIndex >= sources.length) return '';
        const source = sources[chunkIndex];
        if (!source || !source.uri) return '';

        const titleAttr = `Source: ${source.title || source.uri}`.replace(/"/g, '&quot;');
        const citationLabel = `[${chunkIndex + 1}]`;
        return `<a href="${source.uri}" target="_blank" rel="noopener noreferrer" class="citation-ref" title="${titleAttr}">${citationLabel}</a>`;
      })
      .join('');

    if (citationLinksHtml) {
      contentWithCitations =
        contentWithCitations.slice(0, charEndIndex) + citationLinksHtml + contentWithCitations.slice(charEndIndex);
    }
  }
  return contentWithCitations;
};
