import {
  isAudioFile,
  isAudioMimeType,
  isImageFile,
  isImageMimeType,
  isPdfFile,
  isPdfMimeType,
  isVideoFile,
  isVideoMimeType,
} from '@/utils/file/fileTypeClassification';
import { extractYoutubeVideoId, isYoutubeUrl } from '@/utils/file/youtubeUrl';

import type { ChatMessage, ContentPart, UploadedFile } from '@/types';

export const isYoutubeVideoFile = (file: { name?: string; type?: string; fileUri?: string }): boolean =>
  file.type === 'video/youtube-link' || isYoutubeUrl(file.fileUri) || isYoutubeUrl(file.name);

export const isNavigableVideoFile = (file: { name?: string; type?: string; fileUri?: string }): boolean =>
  isVideoFile(file) || isYoutubeVideoFile(file);

const partMimeType = (part: ContentPart): string | undefined =>
  'inlineData' in part ? part.inlineData?.mimeType : 'fileData' in part ? part.fileData?.mimeType : undefined;

// Pending attachments take precedence over historical files with the same id.
const sessionAttachments = (selectedFiles: UploadedFile[], activeMessages: ChatMessage[]) => {
  const files = [...selectedFiles];
  for (const message of activeMessages) {
    const attachments = message.files;
    if (attachments) files.push(...attachments);
  }
  return files;
};

const collectDeduped = (files: UploadedFile[], keep: (file: UploadedFile) => boolean): UploadedFile[] => {
  const byId = new Map<string, UploadedFile>();
  for (const file of files) {
    if (file && keep(file) && !byId.has(file.id)) {
      byId.set(file.id, file);
    }
  }
  return [...byId.values()];
};

/** Collect every audio attachment of the current session, same ordering rules. */
export const collectSessionAudioFiles = (
  selectedFiles: UploadedFile[],
  activeMessages: ChatMessage[],
): UploadedFile[] => collectDeduped(sessionAttachments(selectedFiles, activeMessages), isAudioFile);

/** Collect every image attachment of the current session, same ordering rules. */
export const collectSessionImageFiles = (
  selectedFiles: UploadedFile[],
  activeMessages: ChatMessage[],
): UploadedFile[] => collectDeduped(sessionAttachments(selectedFiles, activeMessages), isImageFile);

export const collectSessionMediaFiles = (selectedFiles: UploadedFile[], activeMessages: ChatMessage[]) => {
  const files = sessionAttachments(selectedFiles, activeMessages);
  return {
    pdfs: collectDeduped(files, isPdfFile),
    videos: collectDeduped(files, isNavigableVideoFile),
    audios: collectDeduped(files, isAudioFile),
    images: collectDeduped(files, isImageFile),
  };
};

// All inline locators read the same immutable store arrays. Weak keys let old
// sessions and discarded drafts go when the store releases them.
type SessionMedia = ReturnType<typeof collectSessionMediaFiles>;
const mediaByMessages = new WeakMap<ChatMessage[], WeakMap<UploadedFile[], SessionMedia>>();

export const selectSessionMediaFiles = (state: { activeMessages: ChatMessage[]; selectedFiles: UploadedFile[] }) => {
  const { activeMessages, selectedFiles } = state;
  let byDraft = mediaByMessages.get(activeMessages);
  if (!byDraft) {
    byDraft = new WeakMap();
    mediaByMessages.set(activeMessages, byDraft);
  }
  const cached = byDraft.get(selectedFiles);
  if (cached) return cached;
  const media = collectSessionMediaFiles(selectedFiles, activeMessages);
  byDraft.set(selectedFiles, media);
  return media;
};

/** True when any API part carries a PDF payload (inline or Files-API reference). */
export const partsContainPdf = (parts: ContentPart[] | undefined): boolean =>
  !!parts?.some((part) => isPdfMimeType(partMimeType(part)));

/** True when any API part carries a video payload (inline, Files-API reference, or YouTube URI). */
export const partsContainVideo = (parts: ContentPart[] | undefined): boolean =>
  !!parts?.some((part) => {
    const mime = partMimeType(part);
    if (isVideoMimeType(mime)) return true;
    if ('fileData' in part && isYoutubeUrl(part.fileData?.fileUri)) return true;
    return false;
  });

/** True when any API part carries an audio payload (inline or Files-API reference). */
export const partsContainAudio = (parts: ContentPart[] | undefined): boolean =>
  !!parts?.some((part) => isAudioMimeType(partMimeType(part)));

/** True when any API part carries an image payload (inline or Files-API reference). */
export const partsContainImage = (parts: ContentPart[] | undefined): boolean =>
  !!parts?.some((part) => isImageMimeType(partMimeType(part)));

/**
 * Resolves a target file from a list given an optional locator file name
 * (from locate markers or seek URLs) and an optional active file id.
 * Handles path prefixes, case insensitivity, missing extensions, and bidirectional substring matches.
 */
export const resolveNamedFile = <T extends { id: string; name: string; fileUri?: string }>(
  files: T[],
  locateName?: string,
  activeFileId?: string | null,
): T | undefined => {
  if (files.length === 0) return undefined;

  if (locateName) {
    const raw = locateName.trim();
    const base = raw.split('/').pop()?.split('\\').pop() ?? raw;
    const lowerRaw = raw.toLowerCase();
    const lowerBase = base.toLowerCase();
    const baseWithoutExt = lowerBase.replace(/\.[^/.]+$/, '');

    // 0. YouTube Video ID or URL match
    const locateYoutubeId = extractYoutubeVideoId(raw);
    if (locateYoutubeId) {
      const matchById = files.find((file) => {
        const fileId = extractYoutubeVideoId(file.fileUri) || extractYoutubeVideoId(file.name);
        return fileId === locateYoutubeId;
      });
      if (matchById) return matchById;
    }

    const matchByUri = files.find(
      (file) => file.fileUri && (file.fileUri === raw || file.fileUri.toLowerCase() === lowerRaw),
    );
    if (matchByUri) return matchByUri;

    // 1. Exact match (raw or base name)
    const exact = files.find((file) => file.name === raw || file.name === base);
    if (exact) return exact;

    // 2. Case-insensitive exact match
    const caseExact = files.find((file) => {
      const lowerName = file.name.toLowerCase();
      return lowerName === lowerRaw || lowerName === lowerBase;
    });
    if (caseExact) return caseExact;

    // 3. Name without extension match
    const noExtMatch = files.find((file) => {
      const nameWithoutExt = file.name.toLowerCase().replace(/\.[^/.]+$/, '');
      return nameWithoutExt === baseWithoutExt;
    });
    if (noExtMatch) return noExtMatch;

    // 4. Substring / bidirectional match
    const subMatch = files.find((file) => {
      const lowerName = file.name.toLowerCase();
      const nameWithoutExt = lowerName.replace(/\.[^/.]+$/, '');
      return (
        lowerName.includes(lowerBase) ||
        lowerBase.includes(lowerName) ||
        (baseWithoutExt.length >= 3 &&
          (nameWithoutExt.includes(baseWithoutExt) || baseWithoutExt.includes(nameWithoutExt)))
      );
    });
    if (subMatch) return subMatch;
  }

  if (activeFileId) {
    const current = files.find((file) => file.id === activeFileId);
    if (current) return current;
  }

  return files[0];
};

/** Returns a human-friendly display name for a media file (e.g. "YouTube (videoId)" for YouTube links). */
export const formatMediaNavDisplayName = (file: { name: string; fileUri?: string }): string => {
  const ytId = extractYoutubeVideoId(file.fileUri) || extractYoutubeVideoId(file.name);
  if (ytId) {
    return `YouTube (${ytId})`;
  }
  return file.name;
};

export { isAudioFile, isImageFile, isPdfFile };
