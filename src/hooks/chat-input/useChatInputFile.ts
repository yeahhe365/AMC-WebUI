import { useCallback, type Dispatch, type MutableRefObject, type RefObject, type SetStateAction } from 'react';
import { type AttachmentConfiguration, type UploadedFile, type SetSelectedFiles } from '@/types';
import { cleanupFilePreviewUrl } from '@/utils/file/filePreviewUrls';
import { useFilePreProcessingEffects } from './useFilePreProcessingEffects';
import { useChatInputFileUi } from './useChatInputFileUi';
import type { ChatInputBooleanUpdate } from '@/utils/chat-input/chatInputStateMachine';

interface ChatInputFileRefs {
  fileInputRef: RefObject<HTMLInputElement | null>;
  imageInputRef: RefObject<HTMLInputElement | null>;
  folderInputRef: RefObject<HTMLInputElement | null>;
  zipInputRef: RefObject<HTMLInputElement | null>;
  cameraInputRef: RefObject<HTMLInputElement | null>;
  videoInputRef?: RefObject<HTMLInputElement | null>;
}

interface UseChatInputFileParams {
  fileIdInput: string;
  isAddingById: boolean;
  setAddingById: (value: ChatInputBooleanUpdate) => void;
  setFileIdInput: Dispatch<SetStateAction<string>>;
  setInputText: Dispatch<SetStateAction<string>>;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  selectedFiles: UploadedFile[];
  setSelectedFiles: SetSelectedFiles;
  setAppFileError: (error: string | null) => void;
  onProcessFiles: (files: FileList | File[]) => Promise<void>;
  onAddFileById: (fileId: string) => Promise<void>;
  isLoading: boolean;
  fileRefs: ChatInputFileRefs;
  justInitiatedFileOpRef: MutableRefObject<boolean>;
}

export const useChatInputFile = ({
  fileIdInput,
  isAddingById,
  setAddingById,
  setFileIdInput,
  setInputText,
  textareaRef,
  selectedFiles,
  setSelectedFiles,
  setAppFileError,
  onProcessFiles,
  onAddFileById,
  isLoading,
  fileRefs,
  justInitiatedFileOpRef,
}: UseChatInputFileParams) => {
  const { fileInputRef, imageInputRef, folderInputRef, zipInputRef, cameraInputRef, videoInputRef } = fileRefs;

  const filePreProcessing = useFilePreProcessingEffects({
    fileInputRef,
    imageInputRef,
    folderInputRef,
    zipInputRef,
    justInitiatedFileOpRef,
    onProcessFiles,
    setSelectedFiles,
    setAppFileError,
  });

  const { modalsState, localFileState } = useChatInputFileUi({
    selectedFiles,
    setSelectedFiles,
    setInputText,
    setAppFileError,
    onProcessFiles,
    onOpenFolderPicker: filePreProcessing.handleOpenFolderPicker,
    onScreenshot: filePreProcessing.handleScreenshot,
    fileInputRef,
    imageInputRef,
    folderInputRef,
    zipInputRef,
    cameraInputRef,
    videoInputRef,
    justInitiatedFileOpRef,
    textareaRef,
    isConverting: filePreProcessing.isConverting,
    setIsConverting: filePreProcessing.setIsConverting,
  });

  const removeSelectedFile = useCallback(
    (fileIdToRemove: string) => {
      setSelectedFiles((prev) => {
        const fileToRemove = prev.find((file) => file.id === fileIdToRemove);
        cleanupFilePreviewUrl(fileToRemove);
        return prev.filter((file) => file.id !== fileIdToRemove);
      });
    },
    [setSelectedFiles],
  );

  const handleAddFileByIdSubmit = useCallback(async () => {
    if (!fileIdInput.trim() || isAddingById || isLoading) {
      return;
    }

    setAddingById(true);
    justInitiatedFileOpRef.current = true;
    try {
      await onAddFileById(fileIdInput.trim());
      setFileIdInput('');
    } finally {
      setAddingById(false);
    }
  }, [fileIdInput, isAddingById, isLoading, justInitiatedFileOpRef, onAddFileById, setAddingById, setFileIdInput]);

  const handleSaveFileConfig = useCallback(
    (fileId: string, updates: AttachmentConfiguration) => {
      setSelectedFiles((prev) => prev.map((file) => (file.id === fileId ? { ...file, ...updates } : file)));
    },
    [setSelectedFiles],
  );

  return {
    filePreProcessing,
    modalsState,
    localFileState,
    removeSelectedFile,
    handleAddFileByIdSubmit,
    handleSaveFileConfig,
  };
};
