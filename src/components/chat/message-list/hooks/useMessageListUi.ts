import { useState, useMemo, useCallback, useContext } from 'react';
import { type AttachmentConfiguration, type UploadedFile, type ChatMessage } from '@/types';
import { useFileModalState } from '@/hooks/ui/useFileModalState';
import { extractMessageImages } from '@/utils/file/messageImages';
import { canPreviewChatFile, ChatPreviewContext } from '@/components/layout/chat-preview/ChatPreviewContext';
import {
  createHtmlPreviewRequest,
  type HtmlPreviewOpenOptions,
  type HtmlPreviewRequest,
} from '@/utils/html-preview/previewPrivilege';

interface UseMessageListUiProps {
  messages: ChatMessage[];
  onUpdateMessageFile: (messageId: string, fileId: string, updates: AttachmentConfiguration) => void;
}

export const useMessageListUi = ({ messages, onUpdateMessageFile }: UseMessageListUiProps) => {
  const openChatPreview = useContext(ChatPreviewContext)?.open;
  const [isHtmlPreviewModalOpen, setIsHtmlPreviewModalOpen] = useState(false);
  const [htmlPreview, setHtmlPreview] = useState<HtmlPreviewRequest | null>(null);

  const allFiles = useMemo(() => messages.flatMap((message) => message.files || []), [messages]);
  const {
    previewFile,
    closePreview,
    allImages,
    currentImageIndex,
    handlePrevImage,
    handleNextImage,
    configuringFile,
    setConfiguringFile,
    openPreview,
    openConfiguration,
  } = useFileModalState<{ file: UploadedFile; messageId: string }>(allFiles);

  const handleFileClick = useCallback(
    (file: UploadedFile, messageId?: string) => {
      const targetMessage = messageId
        ? messages.find((message) => message.id === messageId)
        : messages.find(
            (message) =>
              message.files?.some(
                (candidateFile) =>
                  candidateFile.id === file.id ||
                  (Boolean(candidateFile.dataUrl) && candidateFile.dataUrl === file.dataUrl),
              ) ||
              (Boolean(file.dataUrl) && message.content?.includes(file.dataUrl!)) ||
              (Boolean(file.id) && file.id.startsWith(`${message.id}-`)),
          );

      const messageImages = targetMessage ? extractMessageImages(targetMessage) : [];
      const matchedFile =
        messageImages.find((image) => image.id === file.id) ??
        messageImages.find((image) => Boolean(image.dataUrl) && image.dataUrl === file.dataUrl) ??
        file;
      if (canPreviewChatFile(matchedFile) && openChatPreview) {
        const gallery = (targetMessage?.files ?? allFiles).filter(canPreviewChatFile);
        const attachedIds = new Set(gallery.map((attachment) => attachment.id));
        gallery.push(...messageImages.filter((image) => !attachedIds.has(image.id) && canPreviewChatFile(image)));
        openChatPreview({ kind: 'file', file: matchedFile, gallery });
      } else {
        openPreview(matchedFile, { galleryFiles: messageImages });
      }
    },
    [allFiles, messages, openChatPreview, openPreview],
  );

  const handleOpenHtmlPreview = useCallback((htmlContent: string, options?: HtmlPreviewOpenOptions) => {
    setHtmlPreview(createHtmlPreviewRequest(htmlContent, options));
    setIsHtmlPreviewModalOpen(true);
  }, []);

  const handleCloseHtmlPreview = useCallback(() => {
    setIsHtmlPreviewModalOpen(false);
    setHtmlPreview(null);
  }, []);

  const handleConfigureFile = useCallback(
    (file: UploadedFile, messageId: string) => {
      openConfiguration({ file, messageId });
    },
    [openConfiguration],
  );

  const handleSaveFileConfig = useCallback(
    (fileId: string, updates: AttachmentConfiguration) => {
      if (configuringFile) {
        onUpdateMessageFile(configuringFile.messageId, fileId, updates);
      }
    },
    [configuringFile, onUpdateMessageFile],
  );

  return {
    previewFile,
    isHtmlPreviewModalOpen,
    htmlPreview,
    configuringFile,
    setConfiguringFile,
    handleFileClick,
    closeFilePreviewModal: closePreview,
    allImages,
    currentImageIndex,
    handlePrevImage,
    handleNextImage,
    handleOpenHtmlPreview,
    handleCloseHtmlPreview,
    handleConfigureFile,
    handleSaveFileConfig,
  };
};
