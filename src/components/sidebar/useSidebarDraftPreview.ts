import { useEffect, useState } from 'react';
import { dbService } from '@/services/db/dbService';
import { logService } from '@/services/logService';
import { useChatDraftStore } from '@/stores/chatDraftStore';
import { useChatStore } from '@/stores/chatStore';

export const useSidebarDraftPreview = (sessionId: string | null): string | null => {
  const draft = useChatDraftStore((state) => (sessionId ? state.drafts[sessionId] : undefined));
  const activeAttachmentName = useChatStore((state) =>
    sessionId && sessionId === state.activeSessionId && !state.editingMessageId
      ? (state.selectedFiles[0]?.name ?? null)
      : undefined,
  );
  const [attachment, setAttachment] = useState<{ sessionId: string; name: string } | null>(null);

  useEffect(() => {
    if (!sessionId) return;

    useChatDraftStore.getState().hydrateLegacySessionDraft(sessionId);
    let initialReadIsCurrent = true;
    const update = (name: string | null) => {
      setAttachment((previous) => {
        if (!name) return null;
        return previous?.sessionId === sessionId && previous.name === name ? previous : { sessionId, name };
      });
    };
    const unsubscribe = dbService.subscribeToDraftAttachmentChanges((changedId, name) => {
      if (changedId === sessionId) {
        initialReadIsCurrent = false;
        update(name);
      }
    });
    void dbService.getDraftAttachmentName(sessionId).then(
      (name) => {
        if (initialReadIsCurrent) update(name);
      },
      (error) => {
        if (initialReadIsCurrent) logService.warn('Draft attachment preview could not be loaded.', error);
      },
    );

    return () => {
      initialReadIsCurrent = false;
      unsubscribe();
    };
  }, [sessionId]);

  const text = draft?.inputText.trim() || draft?.ttsContext.trim() || draft?.quotes.find((quote) => quote.trim());
  if (text) {
    const preview = text.trim().replace(/\s+/g, ' ');
    return preview.length > 120 ? `${preview.slice(0, 120).trimEnd()}…` : preview;
  }

  if (activeAttachmentName !== undefined) return activeAttachmentName;
  return attachment?.sessionId === sessionId ? attachment.name : null;
};
