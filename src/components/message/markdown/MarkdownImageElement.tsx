import React, { type RefObject } from 'react';
import type { UploadedFile } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import type { MarkdownHandlers, MarkdownImageProps } from './markdownTypes';

interface MarkdownImageElementProps extends MarkdownImageProps {
  isInteractive: boolean;
  handlersRef: RefObject<MarkdownHandlers>;
  messageId?: string;
}

export const MarkdownImageElement: React.FC<MarkdownImageElementProps> = ({
  src,
  alt,
  className,
  isInteractive,
  handlersRef,
  messageId,
  ...rest
}) => {
  const { t } = useI18n();
  const image = <img src={src} alt={alt} className={className} {...rest} />;
  if (!isInteractive || !src) return image;

  return (
    <button
      type="button"
      data-file-preview-trigger=""
      aria-label={alt ? `${t('preview')} · ${alt}` : t('preview')}
      className="inline-block max-w-full cursor-pointer rounded-md align-middle hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
      onClick={(event) => {
        event.stopPropagation();
        event.currentTarget.focus({ preventScroll: true });
        const prefix = messageId ? `${messageId}-inline` : 'inline-img';
        const isDataImage = src.startsWith('data:image/');
        const file: UploadedFile = {
          id: `${prefix}-${Date.now()}`,
          name: alt || (isDataImage ? 'generated-plot.png' : 'image'),
          type: isDataImage ? src.split(';')[0].slice(5) : 'image/jpeg',
          size: 0,
          dataUrl: src,
          uploadState: 'active',
        };
        handlersRef.current?.onImageClick(file, messageId);
      }}
    >
      {image}
    </button>
  );
};
