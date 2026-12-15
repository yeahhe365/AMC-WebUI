import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Check, ClipboardCopy } from 'lucide-react';
import { useCopyToClipboard } from '@/hooks/ui/useCopyToClipboard';

import { toastError, toastSuccess } from '@/stores/toastStore';

interface MessageCopyButtonProps {
  textToCopy?: string;
  isOpenUi?: boolean;
  className?: string;
  iconSize?: number;
}

export const MessageCopyButton: React.FC<MessageCopyButtonProps> = ({
  textToCopy,
  isOpenUi,
  className,
  iconSize = 14,
}) => {
  const { t } = useI18n();
  const { isCopied, copyToClipboard } = useCopyToClipboard();

  const handleCopy = async () => {
    if (!textToCopy) return;
    const text = isOpenUi
      ? await import('@/features/open-ui/answerText')
          .then(({ formatOpenUiAsText }) => formatOpenUiAsText(textToCopy))
          .catch(() => textToCopy)
      : textToCopy;
    if (await copyToClipboard(text)) toastSuccess(t('copiedButtonTitle'));
    else toastError(t('filePreviewCopyFailed'));
  };

  return (
    <button
      onClick={handleCopy}
      disabled={!textToCopy}
      className={className}
      aria-label={isCopied ? t('copiedButtonTitle') : t('copyButtonTitle')}
      title={isCopied ? t('copiedButtonTitle') : t('copyButtonTitle')}
    >
      {isCopied ? (
        <Check size={iconSize} className="text-[var(--theme-text-success)] icon-animate-pop" strokeWidth={1.5} />
      ) : (
        <ClipboardCopy size={iconSize} strokeWidth={1.5} />
      )}
    </button>
  );
};
