import { useState, useEffect, useRef, useMemo } from 'react';
import type { SavedChatSession, ChatGroup } from '@/types';
import type { SupportedLanguage } from '@/i18n/languageRegistry';
import { FOCUS_HISTORY_SEARCH_EVENT } from '@/constants/layout';
import { dbService } from '@/services/db/dbService';
import { logService } from '@/services/logService';
import { compareSessionOrder } from '@/stores/sessionModels';
import type { HistoryDisplayMode } from '@/stores/uiStore';
import { categorizeSessionsByDate, type HistoryTranslator } from './sidebarDateCategorizer';
import { useWindowContext } from '@/contexts/WindowContext';
import { extractSearchSnippet } from '@/utils/chat/searchSnippet';

interface UseSidebarSearchAndFilterProps {
  isOpen: boolean;
  onToggle: () => void;
  sessions: SavedChatSession[];
  groups: ChatGroup[];
  displayMode?: HistoryDisplayMode;
  language: SupportedLanguage;
  t: HistoryTranslator;
}

export const useSidebarSearchAndFilter = ({
  isOpen,
  onToggle,
  sessions,
  groups,
  displayMode = 'group',
  language,
  t,
}: UseSidebarSearchAndFilterProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    query: string;
    matches: Map<string, string | null> | null;
  } | null>(null);
  const trimmedQuery = searchQuery.trim();
  const currentResult = searchResults?.query === trimmedQuery ? searchResults : null;
  const searchMatches = currentResult?.matches ?? undefined;
  const searchPending = Boolean(trimmedQuery && !currentResult);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const { document: targetDocument, window: targetWindow } = useWindowContext();

  useEffect(() => {
    const handleFocusHistorySearch = () => {
      if (!isOpen) {
        onToggle();
      }
      setIsSearching(true);
      targetWindow.setTimeout(() => searchInputRef.current?.focus(), 0);
    };

    targetDocument.addEventListener(FOCUS_HISTORY_SEARCH_EVENT, handleFocusHistorySearch);
    return () => targetDocument.removeEventListener(FOCUS_HISTORY_SEARCH_EVENT, handleFocusHistorySearch);
  }, [isOpen, onToggle, targetDocument, targetWindow]);

  // Debounced DB-backed content search.
  useEffect(() => {
    if (!trimmedQuery) return;

    let cancelled = false;
    const handler = setTimeout(async () => {
      try {
        const matches = await dbService.searchSessions(trimmedQuery, { includeTitles: false });
        if (!cancelled) setSearchResults({ query: trimmedQuery, matches });
      } catch (searchError) {
        logService.error('Search error', searchError);
        if (!cancelled) setSearchResults({ query: trimmedQuery, matches: null });
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(handler);
    };
  }, [trimmedQuery]);

  const filteredSessions = useMemo(() => {
    if (!trimmedQuery) return sessions;

    const query = trimmedQuery.toLowerCase();
    return sessions.filter((session) => {
      if (searchMatches?.has(session.id) || session.title.toLowerCase().includes(query)) return true;
      return extractSearchSnippet(session.messages, trimmedQuery) !== null;
    });
  }, [sessions, trimmedQuery, searchMatches]);

  const sessionsByGroupId = useMemo(() => {
    const map = new Map<string | null, SavedChatSession[]>();
    map.set(null, []);
    groups.forEach((group) => map.set(group.id, []));
    sessions.forEach((session) => {
      const key = session.groupId && map.has(session.groupId) ? session.groupId : null;
      map.get(key)?.push(session);
    });
    map.forEach((sessionList) => sessionList.sort(compareSessionOrder));
    return map;
  }, [sessions, groups]);

  const sortedGroups = useMemo(() => {
    const hasOrderKey = groups.some((group) => group.orderKey);
    if (hasOrderKey) {
      return [...groups].sort((leftGroup, rightGroup) => {
        if (leftGroup.orderKey && rightGroup.orderKey) return leftGroup.orderKey.localeCompare(rightGroup.orderKey);
        if (leftGroup.orderKey) return -1;
        if (rightGroup.orderKey) return 1;
        return rightGroup.timestamp - leftGroup.timestamp;
      });
    }
    return [...groups].sort((leftGroup, rightGroup) => rightGroup.timestamp - leftGroup.timestamp);
  }, [groups]);

  const categorizedUngroupedSessions = useMemo(() => {
    if (displayMode !== 'time') return { categories: {}, categoryOrder: [] as string[] };
    const allUnpinned = sessions.filter((session) => !session.isPinned);
    return categorizeSessionsByDate(allUnpinned, language, t);
  }, [sessions, displayMode, t, language]);

  const unpinnedUngroupedSessions = useMemo(() => {
    if (displayMode === 'time') return [];
    return (sessionsByGroupId.get(null) || []).filter((session) => !session.isPinned);
  }, [sessionsByGroupId, displayMode]);

  const categorizedTimeModePinned = useMemo(() => {
    if (displayMode !== 'time') return [];
    return sessions.filter((session) => session.isPinned);
  }, [sessions, displayMode]);

  return {
    searchQuery,
    searchMatches,
    searchPending,
    setSearchQuery,
    isSearching,
    setIsSearching,
    searchInputRef,
    filteredSessions,
    sessionsByGroupId,
    sortedGroups,
    categorizedUngroupedSessions,
    unpinnedUngroupedSessions,
    categorizedTimeModePinned,
  };
};
