import { logService } from '@/services/logService';
import { useCallback, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import type { SetSelectedFiles } from '@/types';
import { generateUniqueId } from '@/utils/chat/ids';
import { readDirectoryHandle } from '@/utils/import-context/directoryHandleReader';
import { captureScreenImage } from '@/utils/platform/screenCapture';
import { useI18n } from '@/contexts/I18nContext';
import { createProcessingPlaceholderFile, DIRECTORY_PLACEHOLDER_MIME_TYPE } from '@/utils/file-upload/fileUploadPolicy';
import { formatI18nErrorMessage, interpolate } from '@/i18n/interpolate';

interface UseFilePreProcessingEffectsParams {
  fileInputRef: RefObject<HTMLInputElement | null>;
  imageInputRef: RefObject<HTMLInputElement | null>;
  folderInputRef: RefObject<HTMLInputElement | null>;
  zipInputRef: RefObject<HTMLInputElement | null>;
  justInitiatedFileOpRef: MutableRefObject<boolean>;
  onProcessFiles: (files: FileList | File[]) => Promise<void>;
  setSelectedFiles: SetSelectedFiles;
  setAppFileError: (error: string | null) => void;
}

export const useFilePreProcessingEffects = ({
  fileInputRef,
  imageInputRef,
  folderInputRef,
  zipInputRef,
  justInitiatedFileOpRef,
  onProcessFiles,
  setSelectedFiles,
  setAppFileError,
}: UseFilePreProcessingEffectsParams) => {
  const { t } = useI18n();
  const [isConverting, setIsConverting] = useState(false);
  const [isScreenCapturing, setIsScreenCapturing] = useState(false);
  const isScreenCapturingRef = useRef(false);

  const handleScreenshot = useCallback(async () => {
    if (isScreenCapturingRef.current) {
      return;
    }

    isScreenCapturingRef.current = true;
    setIsScreenCapturing(true);
    try {
      const blob = await captureScreenImage({
        unsupported: t('screenCaptureUnsupported'),
        startFailed: (message) => formatI18nErrorMessage(t, 'screenCaptureStartFailed', message),
      });

      if (!blob) {
        return;
      }

      const fileName = `screenshot-${new Date().toISOString().slice(0, 19).replace(/[:]/g, '-')}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });
      justInitiatedFileOpRef.current = true;
      await onProcessFiles([file]);
    } catch (screenshotError) {
      logService.error('Failed to capture screenshot:', screenshotError);
      setAppFileError(t('screenshotCaptureFailed'));
    } finally {
      isScreenCapturingRef.current = false;
      setIsScreenCapturing(false);
    }
  }, [justInitiatedFileOpRef, onProcessFiles, setAppFileError, t]);

  const processFolderImport = useCallback(
    async (files: File[] | FileList, emptyDirectoryPaths: string[] = []) => {
      const fileCount = files.length;
      if (fileCount === 0 && emptyDirectoryPaths.length === 0) {
        return;
      }

      const tempId = generateUniqueId();

      setIsConverting(true);
      setSelectedFiles((prev) => [
        ...prev,
        createProcessingPlaceholderFile({
          id: tempId,
          name: t('folderProcessing'),
          type: DIRECTORY_PLACEHOLDER_MIME_TYPE,
          size: 0,
        }),
      ]);

      try {
        justInitiatedFileOpRef.current = true;
        const { generateFolderContext } = await import('@/utils/import-context/loaders');
        const contextFile = await generateFolderContext(files, {
          emptyDirectoryPaths,
        });
        setSelectedFiles((prev) => prev.filter((file) => file.id !== tempId));
        await onProcessFiles([contextFile]);
      } catch (folderImportError) {
        logService.error('Failed to process folder import.', folderImportError);
        setAppFileError(t('folderProcessFailed'));
        setSelectedFiles((prev) => prev.filter((file) => file.id !== tempId));
      } finally {
        setIsConverting(false);
      }
    },
    [justInitiatedFileOpRef, onProcessFiles, setAppFileError, setSelectedFiles, t],
  );

  const handleOpenFolderPicker = useCallback(async () => {
    if (!window.showDirectoryPicker) {
      return;
    }

    try {
      const directoryHandle = await window.showDirectoryPicker({ mode: 'read' });
      const dropped = await readDirectoryHandle(directoryHandle);
      await processFolderImport(dropped.files, dropped.emptyDirectoryPaths);
    } catch (pickerError) {
      const errorName = pickerError instanceof DOMException ? pickerError.name : '';
      if (errorName !== 'AbortError' && errorName !== 'NotAllowedError') {
        logService.error('Failed to read folder picker selection.', pickerError);
        setAppFileError(t('folderProcessFailed'));
      }
    }
  }, [processFolderImport, setAppFileError, t]);

  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      if (event.target.files?.length) {
        justInitiatedFileOpRef.current = true;
        await onProcessFiles(event.target.files);
      }

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      if (imageInputRef.current) {
        imageInputRef.current.value = '';
      }
    },
    [fileInputRef, imageInputRef, justInitiatedFileOpRef, onProcessFiles],
  );

  const handleFolderChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      if (event.target.files?.length) {
        await processFolderImport(event.target.files);
      }

      if (folderInputRef.current) {
        folderInputRef.current.value = '';
      }
    },
    [folderInputRef, processFolderImport],
  );

  const processZipImport = useCallback(
    async (files: File[] | FileList) => {
      const rawFiles = Array.isArray(files) ? files : Array.from(files);
      if (rawFiles.length === 0) {
        return;
      }

      for (const zipFile of rawFiles) {
        const tempId = generateUniqueId();

        setIsConverting(true);
        setSelectedFiles((prev) => [
          ...prev,
          createProcessingPlaceholderFile({
            id: tempId,
            name: interpolate(t('fileProcessingZip'), { filename: zipFile.name }),
            type: DIRECTORY_PLACEHOLDER_MIME_TYPE,
            size: zipFile.size,
          }),
        ]);

        try {
          justInitiatedFileOpRef.current = true;
          const { generateZipContext } = await import('@/utils/import-context/loaders');
          const contextFile = await generateZipContext(zipFile);
          setSelectedFiles((prev) => prev.filter((file) => file.id !== tempId));
          await onProcessFiles([contextFile]);
        } catch (zipError) {
          logService.error('Failed to process zip import.', zipError);
          const errorMessage = zipError instanceof Error && zipError.message ? zipError.message : t('zipProcessFailed');
          setAppFileError(errorMessage);
          setSelectedFiles((prev) => prev.filter((file) => file.id !== tempId));
        } finally {
          setIsConverting(false);
        }
      }
    },
    [justInitiatedFileOpRef, onProcessFiles, setAppFileError, setSelectedFiles, t],
  );

  const handleZipChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      if (event.target.files?.length) {
        await processZipImport(event.target.files);
      }

      if (zipInputRef.current) {
        zipInputRef.current.value = '';
      }
    },
    [processZipImport, zipInputRef],
  );

  return {
    isConverting,
    isScreenCapturing,
    setIsConverting,
    handleScreenshot,
    handleOpenFolderPicker,
    handleFileChange,
    handleFolderChange,
    handleZipChange,
    processZipImport,
  };
};
