import React, { type RefObject } from 'react';
import { type ChatMessage } from '@/types';
import { useMessageExport, type ExportType } from './useMessageExport';
import { ExportModal } from './ExportModal';

interface MessageExportDialogProps {
  message: ChatMessage;
  sessionTitle?: string;
  messageIndex?: number;
  themeId: string;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}

export const MessageExportDialog: React.FC<MessageExportDialogProps> = ({
  message,
  sessionTitle,
  messageIndex,
  themeId,
  onClose,
  returnFocusRef,
}) => {
  const { exportingType, handleExport } = useMessageExport({
    message,
    sessionTitle,
    messageIndex,
    themeId,
  });

  const onExportSelect = (type: ExportType) => {
    void handleExport(type, onClose);
  };

  return (
    <ExportModal
      isOpen
      onClose={onClose}
      onExport={onExportSelect}
      exportingType={exportingType}
      returnFocusRef={returnFocusRef}
    />
  );
};
