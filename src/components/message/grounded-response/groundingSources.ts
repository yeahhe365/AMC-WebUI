import { getGroundingChunkSource, type GroundingChunkLike, type GroundingSource } from '@/utils/groundingMetadata';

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
  webSearchQueries?: unknown;
  imageSearchQueries?: unknown;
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

export const isGroundingMetadataLike = (value: unknown): value is GroundingMetadataLike =>
  typeof value === 'object' && value !== null;

export const extractSources = (metadata: unknown) => {
  if (!isGroundingMetadataLike(metadata)) return [];

  const uniqueSources = new Map<string, { uri: string; title: string }>();

  const addSource = (uri: string, title?: string) => {
    if (uri && !uniqueSources.has(uri)) {
      uniqueSources.set(uri, { uri, title: title || getDomain(uri) });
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

export const extractSearchQueries = (metadata: unknown): string[] => {
  if (!isGroundingMetadataLike(metadata)) return [];

  const queries = new Set<string>();
  for (const values of [metadata.webSearchQueries, metadata.imageSearchQueries]) {
    if (!Array.isArray(values)) continue;
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) queries.add(value.trim());
    }
  }
  return [...queries];
};
