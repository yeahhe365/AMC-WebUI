import { createContext, type RefObject } from 'react';
import type { UploadedFile } from '@/types';
import type { MarkdownHandlers, MarkdownRendererProps } from './markdownTypes';

export interface MarkdownComponentsContextValue {
  handlersRef: RefObject<MarkdownHandlers>;
  onLiveArtifactFollowUp?: MarkdownRendererProps['onLiveArtifactFollowUp'];
  isInteractive: boolean;
  messageId?: string;
  files?: UploadedFile[];
  isLoading: boolean;
  expandCodeBlocksByDefault: boolean;
  isMermaidRenderingEnabled: boolean;
  isGraphvizRenderingEnabled: boolean;
  themeId: string;
  diagramLoadMode?: 'deferred' | 'eager';
  diagramRenderDelayMs?: number;
  liveArtifactFontSize?: number;
  allowOpenUi?: boolean;
  hasPendingCodeExecution?: boolean;
  previewLabel: string;
}

export const MarkdownSourceOffset = createContext(0);
export const MarkdownCodeTail = createContext<{ offset: number; text: string } | null>(null);

export const MarkdownComponentsContext = createContext<MarkdownComponentsContextValue | null>(null);
