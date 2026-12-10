import { createContext, type RefObject } from 'react';
import type { UploadedFile } from '@/types';
import { getFileKindFlags } from '@/utils/file/fileTypeClassification';
import type { AnswerPartName } from '@/features/open-ui/answerLibrary';

export type OpenUiVisualPart = Extract<AnswerPartName, 'Bars' | 'Branches' | 'Comparison' | 'Flow'>;

export interface OpenUiPreviewRequest {
  kind: 'openui';
  part: OpenUiVisualPart;
  value: unknown;
  fontSize?: number;
}

export interface ChatFilePreviewRequest {
  kind: 'file';
  file: UploadedFile;
  gallery?: UploadedFile[];
}

export type ChatPreviewRequest = OpenUiPreviewRequest | ChatFilePreviewRequest;

export interface CapturedReadingPosition {
  restore: () => void;
  cancel: () => void;
}

interface ChatPreviewControls {
  open: (preview: ChatPreviewRequest, trigger?: HTMLElement) => void;
  captureReadingPosition: RefObject<(() => CapturedReadingPosition | undefined) | null>;
}

export const ChatPreviewContext = createContext<ChatPreviewControls | null>(null);

export function canPreviewChatFile(file: UploadedFile): boolean {
  const { isImage, isPdf } = getFileKindFlags(file);
  const isAvailable = !file.uploadState || file.uploadState === 'active';
  return isAvailable && !file.error && (isImage || isPdf) && Boolean(file.dataUrl || file.rawFile instanceof Blob);
}
