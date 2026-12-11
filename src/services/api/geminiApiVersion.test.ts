import { describe, expect, it } from 'vitest';
import { PartMediaResolutionLevel } from '@google/genai';
import { getHttpOptionsForContents } from './geminiApiVersion';

describe('geminiApiVersion', () => {
  it('keeps SDK 3.x requests on the v1beta endpoint with per-part media resolution', () => {
    expect(
      getHttpOptionsForContents([
        { parts: [{ text: 'hello' }] },
        {
          parts: [
            {
              inlineData: { mimeType: 'image/png', data: 'abc' },
              mediaResolution: { level: PartMediaResolutionLevel.MEDIA_RESOLUTION_HIGH },
            },
          ],
        },
      ]),
    ).toEqual({ apiVersion: 'v1beta' });
  });

  it('keeps SDK 3.x requests on the v1beta endpoint for text-only contents', () => {
    expect(getHttpOptionsForContents([{ parts: [{ text: 'hello' }] }])).toEqual({ apiVersion: 'v1beta' });
  });
});
