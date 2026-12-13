import { describe, expect, it } from 'vitest';
import {
  getFileKindFlags,
  isAudioMimeType,
  isImageMimeType,
  isMarkdownFile,
  isTextFile,
  isVideoMimeType,
  normalizeMimeType,
  resolveFileCategory,
} from './fileTypeClassification';

describe('fileTypeClassification', () => {
  it('classifies MIME families from one shared helper surface', () => {
    expect(isImageMimeType('image/png')).toBe(true);
    expect(isImageMimeType('image/svg+xml')).toBe(true);
    expect(isAudioMimeType('audio/mpeg')).toBe(true);
    expect(isVideoMimeType('video/mp4')).toBe(true);
    expect(getFileKindFlags({ name: 'youtube.url', type: 'video/youtube-link' }).isYoutube).toBe(true);
    expect(getFileKindFlags({ name: 'report.pdf', type: '' }).isPdf).toBe(true);
  });

  it('uses Gemini-supported media flags for inline-data eligibility', () => {
    expect(getFileKindFlags({ type: 'image/webp' }).isInlineData).toBe(true);
    expect(getFileKindFlags({ type: 'audio/wav' }).isInlineData).toBe(true);
    expect(getFileKindFlags({ type: 'audio/webm' })).toMatchObject({ isAudio: true, isInlineData: false });
    expect(getFileKindFlags({ type: 'video/webm' }).isInlineData).toBe(true);
    expect(getFileKindFlags({ type: 'application/pdf' }).isInlineData).toBe(true);
    expect(getFileKindFlags({ type: 'application/vnd.ms-excel' }).isInlineData).toBe(false);
  });

  it('returns reusable kind flags that components can consume without parsing MIME strings', () => {
    const flags = getFileKindFlags({ name: 'diagram.svg', type: 'image/svg+xml' });

    expect(flags).toMatchObject({
      category: 'image',
      isImage: true,
      isAudio: false,
      isVideo: false,
      isYoutube: false,
      isPdf: false,
      isInlineData: true,
    });

    const nonStandardSvgFlags = getFileKindFlags({ name: 'icon.svg', type: 'text/xml' });
    expect(nonStandardSvgFlags.isImage).toBe(true);

    const emptyMimeSvgFlags = getFileKindFlags({ name: 'vector.svg', type: '' });
    expect(emptyMimeSvgFlags.isImage).toBe(true);
  });

  it('keeps resolveFileCategory compatible with existing UI categories', () => {
    expect(resolveFileCategory({ type: 'video/youtube-link' })).toBe('youtube');
    expect(resolveFileCategory({ type: 'application/pdf' })).toBe('pdf');
    expect(resolveFileCategory({ type: 'text/plain' })).toBe('text');
    expect(
      resolveFileCategory({ type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
    ).toBe('doc');
    expect(resolveFileCategory({ type: 'application/vnd.ms-powerpoint' })).toBe('presentation');
    expect(resolveFileCategory({ type: 'application/zip' })).toBe('archive');
    expect(resolveFileCategory({ type: 'application/x-unknown' })).toBe('text');
    expect(resolveFileCategory({ type: 'image/png', error: 'upload failed' })).toBe('error');
  });

  it('classifies text and Markdown files from the same helper surface', () => {
    expect(isTextFile({ name: 'notes.md', type: '' })).toBe(true);
    expect(isTextFile({ name: 'config.json', type: 'application/json' })).toBe(true);
    expect(isTextFile({ name: 'photo.png', type: 'image/png' })).toBe(false);
    expect(isMarkdownFile({ name: 'README.markdown', type: '' })).toBe(true);
    expect(isMarkdownFile({ name: 'README.txt', type: 'text/plain' })).toBe(false);
  });

  it('imports extensionless files as text without treating the whole name as an extension', () => {
    expect(isTextFile({ name: 'Dockerfile', type: '' })).toBe(true);
    expect(isTextFile({ name: 'LICENSE', type: 'application/octet-stream' })).toBe(true);
    expect(isTextFile({ name: 'sql', type: '' })).toBe(true);
    expect(isMarkdownFile({ name: 'markdown', type: '' })).toBe(false);
    expect(isTextFile({ name: 'photo', type: 'image/png' })).toBe(false);
    expect(isTextFile({ name: 'Gemini 3.8 Flash 专项核验', type: '' })).toBe(true);
    expect(isTextFile({ name: 'Gemini 3.8 Flash 专项核验', type: 'application/octet-stream' })).toBe(true);
    expect(isTextFile({ name: 'notes.md', type: '' })).toBe(true);
    expect(isTextFile({ name: 'report.pdf', type: '' })).toBe(false);
  });

  it('normalizes mime types by trimming, lowercasing, and stripping parameters', () => {
    expect(normalizeMimeType(' AUDIO/WAV; codecs="1" ')).toBe('audio/wav');
    expect(normalizeMimeType('text/plain; charset=UTF-8')).toBe('text/plain');
    expect(normalizeMimeType(undefined)).toBe('');
  });

  it('resolves rich file categories even when MIME type is absent or generic', () => {
    expect(resolveFileCategory({ name: 'analysis.py', type: '' })).toBe('code');
    expect(resolveFileCategory({ name: 'App.tsx', type: 'application/octet-stream' })).toBe('code');
    expect(resolveFileCategory({ name: 'data.json', type: 'application/json' })).toBe('code');
    expect(resolveFileCategory({ name: 'budget.xlsx', type: '' })).toBe('spreadsheet');
    expect(resolveFileCategory({ name: 'contract.docx', type: '' })).toBe('doc');
    expect(resolveFileCategory({ name: 'deck.pptx', type: '' })).toBe('presentation');
    expect(resolveFileCategory({ name: 'bundle.zip', type: '' })).toBe('archive');
    expect(resolveFileCategory({ name: 'manual.pdf', type: '' })).toBe('pdf');
  });
});
