import type { UrlContextItem } from '@/types';

export const getUrlContextItems = (metadata: unknown): UrlContextItem[] => {
  if (!metadata || typeof metadata !== 'object') return [];

  const { urlMetadata, url_metadata } = metadata as { urlMetadata?: unknown; url_metadata?: unknown };
  const items = Array.isArray(urlMetadata) ? urlMetadata : url_metadata;
  if (!Array.isArray(items)) return [];

  return items.filter((item): item is UrlContextItem => {
    if (!item || typeof item !== 'object') return false;
    const url = item.retrievedUrl || item.retrieved_url;
    return typeof url === 'string' && Boolean(url.trim());
  });
};

export const getUrlContextStatus = (item: UrlContextItem) => {
  const value = item.urlRetrievalStatus || item.url_retrieval_status;
  const normalizedStatus = typeof value === 'string' ? value.toUpperCase().replace(/^URL_RETRIEVAL_STATUS_/, '') : '';

  switch (normalizedStatus) {
    case 'SUCCESS':
      return { kind: 'success', labelKey: 'urlContextStatusSuccess' } as const;
    case 'PAYWALL':
      return { kind: 'paywall', labelKey: 'urlContextStatusPaywall' } as const;
    case 'UNSAFE':
      return { kind: 'unsafe', labelKey: 'urlContextStatusUnsafe' } as const;
    case 'ERROR':
    case 'FAILED':
      return { kind: 'error', labelKey: 'urlContextStatusError' } as const;
    default:
      return { kind: 'unspecified', labelKey: 'unknown' } as const;
  }
};

export const isUrlContextIssue = (item: UrlContextItem) => {
  const { kind } = getUrlContextStatus(item);
  return kind === 'error' || kind === 'unsafe' || kind === 'paywall';
};
