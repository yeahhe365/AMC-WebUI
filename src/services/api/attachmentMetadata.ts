import type { HttpOptions } from '@google/genai';
import type { ContentPart } from '@/types';

// The SDK Part converter predates these fields. Restore them at the HTTP boundary.
export const withAttachmentMetadata = <Config extends { httpOptions?: HttpOptions }>(
  config: Config | undefined,
  contents: Array<{ role?: string; parts?: ContentPart[] }>,
): Config | { httpOptions: HttpOptions } | undefined => {
  if (
    !contents.some(({ parts }) =>
      parts?.some(
        (part) => part.documentMetadata || part.spreadsheetMetadata || part.audioMetadata || part.imageMetadata,
      ),
    )
  ) {
    return config;
  }

  return {
    ...config,
    httpOptions: {
      ...config?.httpOptions,
      extraBody: { ...config?.httpOptions?.extraBody, contents },
    },
  };
};
