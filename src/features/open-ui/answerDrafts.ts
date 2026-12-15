import { createContext, useContext, useMemo, useState } from 'react';
import { createLruCache, type LruCache } from '@/utils/cache/lruCache';
import type { LiveArtifactInteractionValue } from '@/utils/live-ui/liveUiInteraction';

type Draft = Record<string, LiveArtifactInteractionValue>;

export interface AnswerDrafts {
  sessionId: string | null;
  checklists: LruCache<string, Draft>;
  forms?: LruCache<string, Draft>;
}

// Keep edits through navigation and virtual row unmounts. Exports only receive checklist state.
export function useAnswerDrafts(sessionId: string | null) {
  const [checklists] = useState(() => createLruCache<Draft>({ limit: 32 }));
  const [forms] = useState(() => createLruCache<Draft>({ limit: 32 }));
  return useMemo(() => ({ sessionId, checklists, forms }), [sessionId, checklists, forms]);
}

export const AnswerDraftContext = createContext<AnswerDrafts | null>(null);
export const AnswerPartKey = createContext<string | undefined>(undefined);

export function useAnswerDraft(kind: 'checklists' | 'forms', signature: string, initial: () => Draft) {
  const drafts = useContext(AnswerDraftContext);
  const cache = drafts?.[kind];
  const partKey = useContext(AnswerPartKey);
  const key = drafts?.sessionId && partKey ? JSON.stringify([drafts.sessionId, partKey, signature]) : null;
  const [state, setState] = useState(() => (key && cache?.get(key)) || initial());

  const updateField = (field: string, value: LiveArtifactInteractionValue) => {
    const next = { ...state, [field]: value };
    setState(next);
    if (key) cache?.set(key, next);
  };

  return [state, updateField] as const;
}
