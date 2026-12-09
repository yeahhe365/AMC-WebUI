import { getGroundingChunkSource, type GroundingChunkLike, type GroundingSource } from '@/utils/groundingMetadata';
import { OPEN_UI_FENCE_LANGUAGE } from '@/utils/live-ui/openUiProtocol';
import { getMarkdownCodeBlocks } from '@/utils/markdown/markdownCodeBlocks';

interface GroundingSupport {
  segment?: {
    endIndex?: number;
  };
  groundingChunkIndices?: number[];
}

interface GroundingMetadataLike {
  groundingSupports?: GroundingSupport[];
  groundingChunks?: GroundingChunkLike[];
  citations?: GroundingSource[];
}

export const getDomain = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

export const formatUrlPath = (url: string) => {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const path = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/$/, '');
    return `${host}${path}`;
  } catch {
    return url;
  }
};

const isGroundingMetadataLike = (value: unknown): value is GroundingMetadataLike =>
  typeof value === 'object' && value !== null;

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

export const extractSources = (metadata: unknown) => {
  if (!isGroundingMetadataLike(metadata)) return [];

  const uniqueSources = new Map<string, { uri: string; title: string }>();

  const addSource = (uri: string, title?: string) => {
    if (uri && !uniqueSources.has(uri)) {
      uniqueSources.set(uri, { uri, title: title || new URL(uri).hostname });
    }
  };

  if (metadata.groundingChunks && Array.isArray(metadata.groundingChunks)) {
    metadata.groundingChunks.forEach((chunk) => {
      const source = getGroundingChunkSource(chunk);
      if (source?.uri) {
        addSource(source.uri, source.title);
      }
    });
  }

  if (metadata.citations && Array.isArray(metadata.citations)) {
    metadata.citations.forEach((citation) => {
      if (citation?.uri) {
        addSource(citation.uri, citation.title);
      }
    });
  }

  return Array.from(uniqueSources.values());
};
