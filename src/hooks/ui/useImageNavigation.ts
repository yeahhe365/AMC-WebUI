import { useMemo, useCallback } from 'react';
import { type UploadedFile } from '@/types';
import { isImageMimeType } from '@/utils/file/fileTypeClassification';

export const useImageNavigation = (
  sourceFiles: UploadedFile[],
  currentFile: UploadedFile | null,
  setPreviewFile: (file: UploadedFile | null) => void,
) => {
  // Centralized logic to filter navigable files.
  // If non-image files are present, allows cycling across all valid (non-error) files.
  const images = useMemo(() => {
    if (!sourceFiles) return [];
    const validFiles = sourceFiles.filter((file) => !file.error);
    const imageFiles = validFiles.filter((file) => isImageMimeType(file.type));
    return validFiles.length > imageFiles.length ? validFiles : imageFiles;
  }, [sourceFiles]);

  const currentIndex = useMemo(() => {
    if (!currentFile) return -1;
    const idIndex = images.findIndex((file) => file.id === currentFile.id);
    if (idIndex !== -1) return idIndex;
    return images.findIndex((file) => Boolean(file.dataUrl) && file.dataUrl === currentFile.dataUrl);
  }, [images, currentFile]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setPreviewFile(images[currentIndex - 1]);
    }
  }, [currentIndex, images, setPreviewFile]);

  const handleNext = useCallback(() => {
    if (currentIndex !== -1 && currentIndex < images.length - 1) {
      setPreviewFile(images[currentIndex + 1]);
    }
  }, [currentIndex, images, setPreviewFile]);

  return {
    images,
    currentIndex,
    handlePrev,
    handleNext,
    hasPrev: currentIndex > 0,
    hasNext: currentIndex !== -1 && currentIndex < images.length - 1,
  };
};
