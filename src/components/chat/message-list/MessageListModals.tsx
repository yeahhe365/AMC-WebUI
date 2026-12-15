import React, { Suspense } from 'react';
import { type AttachmentConfiguration, type UploadedFile } from '@/types';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import type { LiveArtifactFollowupPayload } from '@/utils/live-ui/liveUiFollowup';
import type { HtmlPreviewRequest } from '@/utils/html-preview/previewPrivilege';

const LazyHtmlPreviewModal = lazyNamedComponent(
  () => import('@/components/modals/HtmlPreviewModal'),
  'HtmlPreviewModal',
);
const LazyFilePreviewModal = lazyNamedComponent(
  () => import('@/components/modals/FilePreviewModal'),
  'FilePreviewModal',
);
const LazyFileConfigModal = lazyNamedComponent(() => import('@/components/modals/FileConfigModal'), 'FileConfigModal');

interface MessageListConfiguringFile {
  file: UploadedFile;
  messageId: string;
}

interface MessageListModalsProps {
  previewFile?: UploadedFile | null;
  genericPreviewFile?: UploadedFile | null;
  markdownPreviewFile?: UploadedFile | null;
  closeFilePreviewModal: () => void;
  handlePrevImage: () => void;
  handleNextImage: () => void;
  currentImageIndex: number;
  imageCount: number;
  isHtmlPreviewModalOpen: boolean;
  htmlPreview: HtmlPreviewRequest | null;
  handleCloseHtmlPreview: () => void;
  handleLiveArtifactFollowUp?: (payload: LiveArtifactFollowupPayload) => void;
  configuringFile: MessageListConfiguringFile | null;
  setConfiguringFile: (file: MessageListConfiguringFile | null) => void;
  handleSaveFileConfig: (fileId: string, updates: AttachmentConfiguration) => void;
  isGemini3: boolean;
  onImageClick?: (file: UploadedFile) => void;
}

export const MessageListModals: React.FC<MessageListModalsProps> = ({
  previewFile,
  genericPreviewFile,
  markdownPreviewFile,
  closeFilePreviewModal,
  handlePrevImage,
  handleNextImage,
  currentImageIndex,
  imageCount,
  isHtmlPreviewModalOpen,
  htmlPreview,
  handleCloseHtmlPreview,
  handleLiveArtifactFollowUp,
  configuringFile,
  setConfiguringFile,
  handleSaveFileConfig,
  isGemini3,
  onImageClick,
}) => {
  const activePreviewFile = previewFile ?? genericPreviewFile ?? markdownPreviewFile ?? null;

  return (
    <>
      {activePreviewFile && (
        <Suspense fallback={null}>
          <LazyFilePreviewModal
            file={activePreviewFile}
            onClose={closeFilePreviewModal}
            onPrev={handlePrevImage}
            onNext={handleNextImage}
            hasPrev={currentImageIndex > 0}
            hasNext={currentImageIndex !== -1 && currentImageIndex < imageCount - 1}
          />
        </Suspense>
      )}

      {isHtmlPreviewModalOpen && htmlPreview !== null && (
        <Suspense fallback={null}>
          <LazyHtmlPreviewModal
            isOpen={isHtmlPreviewModalOpen}
            onClose={handleCloseHtmlPreview}
            htmlContent={htmlPreview.html}
            initialTrueFullscreenRequest={htmlPreview.initialTrueFullscreen}
            privilege={htmlPreview.privilege}
            themeId={htmlPreview.themeId}
            baseFontSize={htmlPreview.baseFontSize}
            readingFontFamily={htmlPreview.readingFontFamily}
            onLiveArtifactFollowUp={htmlPreview.privilege === 'sanitized' ? handleLiveArtifactFollowUp : undefined}
            onImageClick={onImageClick}
          />
        </Suspense>
      )}

      {configuringFile && (
        <Suspense fallback={null}>
          <LazyFileConfigModal
            isOpen={!!configuringFile}
            onClose={() => setConfiguringFile(null)}
            file={configuringFile.file}
            onSave={handleSaveFileConfig}
            isGemini3={isGemini3}
          />
        </Suspense>
      )}
    </>
  );
};
