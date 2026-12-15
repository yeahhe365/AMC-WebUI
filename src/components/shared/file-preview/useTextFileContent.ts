import { useEffect, useRef, useState } from 'react';
import { logService } from '@/services/logService';
import { type UploadedFile } from '@/types';
import { useI18n } from '@/contexts/I18nContext';

interface UseTextFileContentOptions {
  isEditable?: boolean;
  errorLogLabel: string;
}

export const useTextFileContent = (
  file: UploadedFile,
  content: string | null | undefined,
  onLoad: ((content: string) => void) | undefined,
  { isEditable = false, errorLogLabel }: UseTextFileContentOptions,
) => {
  const { t } = useI18n();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [loaded, setLoaded] = useState<{ url: string; text: string }>();
  const dataUrl = content == null ? file.dataUrl : undefined;

  useEffect(() => {
    if (!dataUrl) return;
    const controller = new AbortController();
    fetch(dataUrl, { signal: controller.signal })
      .then((response) => response.text())
      .then((text) => {
        if (controller.signal.aborted) return;
        setLoaded({ url: dataUrl, text });
        onLoad?.(text);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        logService.error(errorLogLabel, error);
        setLoaded({ url: dataUrl, text: t('filePreviewFailedTextContent') });
      });
    return () => controller.abort();
  }, [dataUrl, errorLogLabel, onLoad, t]);

  const localContent = loaded && loaded.url === dataUrl ? loaded.text : null;
  const isLoading = !!dataUrl && localContent === null;
  useEffect(() => {
    if (isEditable && !isLoading) textareaRef.current?.focus();
  }, [isEditable, isLoading]);

  return { localContent, isLoading, textareaRef };
};
