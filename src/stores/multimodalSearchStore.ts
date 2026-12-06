import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  MultimodalIndexProgress,
  MultimodalMediaCategory,
  MultimodalSearchResult,
} from '@/services/embedding/embeddingTypes';
import {
  indexAllHistoricalItems,
  searchMultimodalByImage,
  searchMultimodalByText,
  searchMultimodalCombined,
} from '@/services/embedding/multimodalSearchEngine';
import { getStoredEmbeddingCount, getStoredIndexStats } from '@/services/embedding/multimodalIndexStore';
import { autoIndexingQueue } from '@/services/embedding/autoIndexingQueue';
import { getErrorMessage } from '@/utils/errorMessage';

export type MultimodalSearchError = 'multimodalSearchRequestFailed' | 'multimodalSearchKeyRejected';
export type MultimodalIndexError = 'multimodalSearchIndexFailed' | 'multimodalSearchKeyRejected';

export interface MultimodalSearchState {
  isOpen: boolean;
  searchQuery: string;
  searchImage: Blob | null;
  searchImagePreviewUrl: string | null;
  categoryFilter: MultimodalMediaCategory | 'all';
  isSearching: boolean;
  hasSearched: boolean;
  isIndexing: boolean;
  isAutoIndexEnabled: boolean;
  indexedCount: number;
  indexProgress: MultimodalIndexProgress | null;
  results: MultimodalSearchResult[];
  selectedResult: MultimodalSearchResult | null;
  searchError: MultimodalSearchError | null;
  indexError: MultimodalIndexError | null;
  cachedQueryText: string | null;
  cachedImageBlob: Blob | null;
  cachedQueryEmbedding: number[] | null;
}

export interface MultimodalSearchActions {
  openModal: (initialQuery?: string) => void;
  closeModal: () => void;
  setSearchQuery: (query: string) => void;
  setSearchImage: (blob: Blob | null, previewUrl?: string | null) => void;
  clearSearchImage: () => void;
  setCategoryFilter: (category: MultimodalMediaCategory | 'all') => void;
  setIsAutoIndexEnabled: (enabled: boolean) => void;
  executeSearch: () => Promise<void>;
  triggerIndexing: (options?: { forceReindex?: boolean }) => Promise<void>;
  refreshIndexStats: () => Promise<void>;
  setSelectedResult: (result: MultimodalSearchResult | null) => void;
  reset: () => void;
}

const emptyResults = {
  results: [] as MultimodalSearchResult[],
  selectedResult: null,
  isSearching: false,
  hasSearched: false,
  searchError: null,
};

const emptyEmbeddingCache = {
  cachedQueryText: null,
  cachedImageBlob: null,
  cachedQueryEmbedding: null,
};

const emptySearch = {
  ...emptyResults,
  ...emptyEmbeddingCache,
  searchQuery: '',
  searchImage: null,
  searchImagePreviewUrl: null,
};

const initialState: MultimodalSearchState = {
  ...emptySearch,
  isOpen: false,
  categoryFilter: 'all',
  isIndexing: false,
  isAutoIndexEnabled: false,
  indexedCount: 0,
  indexProgress: null,
  indexError: null,
};

// Searches can finish after the input changed or a new dialog opened.
let searchVersion = 0;

const revokeImagePreview = (url: string | null) => {
  if (url?.startsWith('blob:')) URL.revokeObjectURL?.(url);
};

const isCredentialError = (error: unknown): boolean =>
  /api[_ ]key[_ ]invalid|invalid api key|api key (?:is (?:invalid|required|expired)|not (?:valid|configured)|expired)|unauthenticated/i.test(
    getErrorMessage(error),
  );

export const useMultimodalSearchStore = create<MultimodalSearchState & MultimodalSearchActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      openModal: (initialQuery = '') => {
        searchVersion++;
        revokeImagePreview(get().searchImagePreviewUrl);
        set({
          ...emptySearch,
          isOpen: true,
          searchQuery: initialQuery,
          indexError: null,
        });
        void get().refreshIndexStats();
        if (initialQuery.trim()) {
          void get().executeSearch();
        }
      },

      closeModal: () => {
        searchVersion++;
        revokeImagePreview(get().searchImagePreviewUrl);
        set({
          ...emptySearch,
          isOpen: false,
          indexError: null,
        });
      },

      setSearchQuery: (query) => {
        if (query === get().searchQuery) return;
        searchVersion++;
        set({ ...emptyResults, searchQuery: query });
      },

      setSearchImage: (blob, previewUrl = null) => {
        const { searchImage, searchImagePreviewUrl } = get();
        if (searchImage === blob && searchImagePreviewUrl === previewUrl) return;
        if (searchImagePreviewUrl !== previewUrl) revokeImagePreview(searchImagePreviewUrl);
        searchVersion++;
        set({
          ...emptyResults,
          ...emptyEmbeddingCache,
          searchImage: blob,
          searchImagePreviewUrl: previewUrl,
        });
      },

      clearSearchImage: () => get().setSearchImage(null),

      setCategoryFilter: (category) => {
        set({ categoryFilter: category });
        const { searchQuery, searchImage } = get();
        if (searchQuery.trim() || searchImage) {
          void get().executeSearch();
        }
      },

      executeSearch: async () => {
        const version = ++searchVersion;
        const { searchQuery, searchImage, categoryFilter, cachedQueryText, cachedImageBlob, cachedQueryEmbedding } =
          get();
        const trimmedQuery = searchQuery.trim();
        if (!trimmedQuery && !searchImage) {
          set({ ...emptyResults, ...emptyEmbeddingCache });
          return;
        }

        set({ ...emptyResults, isSearching: true, hasSearched: true });

        let count = get().indexedCount;
        if (count === 0) {
          count = await getStoredEmbeddingCount().catch(() => 0);
          if (version !== searchVersion) return;
          set({ indexedCount: count });
        }
        if (count === 0) {
          set({ isSearching: false });
          return;
        }

        const isSameQuery =
          trimmedQuery === (cachedQueryText ?? '') &&
          searchImage === cachedImageBlob &&
          Array.isArray(cachedQueryEmbedding) &&
          cachedQueryEmbedding.length > 0;

        const embeddingToUse = isSameQuery ? cachedQueryEmbedding : undefined;

        try {
          let response: { results: MultimodalSearchResult[]; queryEmbedding: number[] };
          if (searchImage && trimmedQuery) {
            response = await searchMultimodalCombined(trimmedQuery, searchImage, {
              category: categoryFilter,
              cachedQueryEmbedding: embeddingToUse,
            });
          } else if (searchImage) {
            response = await searchMultimodalByImage(searchImage, {
              category: categoryFilter,
              cachedQueryEmbedding: embeddingToUse,
            });
          } else {
            response = await searchMultimodalByText(trimmedQuery, {
              category: categoryFilter,
              cachedQueryEmbedding: embeddingToUse,
            });
          }
          if (version !== searchVersion) return;

          set({
            results: response.results,
            isSearching: false,
            cachedQueryText: trimmedQuery,
            cachedImageBlob: searchImage,
            cachedQueryEmbedding: response.queryEmbedding,
          });
        } catch (error) {
          if (version !== searchVersion) return;

          set({
            isSearching: false,
            searchError: isCredentialError(error) ? 'multimodalSearchKeyRejected' : 'multimodalSearchRequestFailed',
          });
        }
      },

      triggerIndexing: async (options = {}) => {
        if (get().isIndexing) return;
        set({ isIndexing: true, indexError: null });
        try {
          await indexAllHistoricalItems((progress) => {
            set({ indexProgress: progress });
          }, options);
          const count = await getStoredEmbeddingCount();
          set({
            isIndexing: false,
            indexedCount: count,
          });
        } catch (error) {
          set({
            isIndexing: false,
            indexError: isCredentialError(error) ? 'multimodalSearchKeyRejected' : 'multimodalSearchIndexFailed',
          });
        }
      },

      refreshIndexStats: async () => {
        try {
          // Show the last persisted count immediately so the modal does not
          // flash a stale zero, then reconcile with the real count.
          const cached = await getStoredIndexStats();
          if (cached) {
            set({ indexedCount: cached.indexedCount });
          }
          const count = await getStoredEmbeddingCount();
          set({ indexedCount: count });
        } catch {
          // ignore
        }
      },

      setIsAutoIndexEnabled: (enabled) => {
        set({ isAutoIndexEnabled: enabled });
        if (!enabled) {
          autoIndexingQueue.clear();
        } else {
          autoIndexingQueue.startIdleCatchup(1000);
        }
      },

      setSelectedResult: (result) => {
        set({ selectedResult: result });
      },

      reset: () => {
        const { searchImagePreviewUrl, isAutoIndexEnabled } = get();
        searchVersion++;
        revokeImagePreview(searchImagePreviewUrl);
        set({ ...initialState, isAutoIndexEnabled });
      },
    }),
    {
      name: 'amc_multimodal_search_preferences',
      partialize: (state) => ({
        isAutoIndexEnabled: state.isAutoIndexEnabled,
      }),
    },
  ),
);

autoIndexingQueue.setDelegate({
  isAutoIndexEnabled: () => useMultimodalSearchStore.getState().isAutoIndexEnabled,
  onIndexedCountChange: (count) => {
    useMultimodalSearchStore.setState({ indexedCount: count });
  },
  onRefreshIndexStats: () => {
    void useMultimodalSearchStore.getState().refreshIndexStats();
  },
});
