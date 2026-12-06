import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useMultimodalSearchStore } from './multimodalSearchStore';
import * as searchEngineModule from '@/services/embedding/multimodalSearchEngine';
import * as indexStoreModule from '@/services/embedding/multimodalIndexStore';

const searchResponse = {
  results: [
    {
      item: {
        id: 'test-1',
        name: 'sunset.png',
        type: 'image/png',
        category: 'image' as const,
        embedding: [0.1],
        updatedAt: 1000,
      },
      similarity: 0.88,
    },
  ],
  queryEmbedding: [0.1],
};

describe('useMultimodalSearchStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useMultimodalSearchStore.getState().reset();
    vi.spyOn(indexStoreModule, 'getStoredEmbeddingCount').mockResolvedValue(5);
    useMultimodalSearchStore.setState({ indexedCount: 5 });
  });

  it('initializes with default state', () => {
    const state = useMultimodalSearchStore.getState();
    expect(state.isOpen).toBe(false);
    expect(state.searchQuery).toBe('');
    expect(state.searchImage).toBeNull();
    expect(state.categoryFilter).toBe('all');
    expect(state.results).toEqual([]);
    expect(state.isSearching).toBe(false);
    expect(state.isIndexing).toBe(false);
    expect(state.isAutoIndexEnabled).toBe(false);
  });

  it('toggles isAutoIndexEnabled', () => {
    expect(useMultimodalSearchStore.getState().isAutoIndexEnabled).toBe(false);

    useMultimodalSearchStore.getState().setIsAutoIndexEnabled(true);
    expect(useMultimodalSearchStore.getState().isAutoIndexEnabled).toBe(true);

    useMultimodalSearchStore.getState().setIsAutoIndexEnabled(false);
    expect(useMultimodalSearchStore.getState().isAutoIndexEnabled).toBe(false);
  });

  it('opens and closes modal, resetting search image state', () => {
    useMultimodalSearchStore.getState().openModal('initial query');
    expect(useMultimodalSearchStore.getState().isOpen).toBe(true);
    expect(useMultimodalSearchStore.getState().searchQuery).toBe('initial query');

    const dummyBlob = new Blob(['data'], { type: 'image/png' });
    useMultimodalSearchStore.getState().setSearchImage(dummyBlob, 'blob:mock-url');
    expect(useMultimodalSearchStore.getState().searchImagePreviewUrl).toBe('blob:mock-url');

    useMultimodalSearchStore.getState().closeModal();
    expect(useMultimodalSearchStore.getState().isOpen).toBe(false);
    expect(useMultimodalSearchStore.getState().searchImage).toBeNull();
    expect(useMultimodalSearchStore.getState().searchImagePreviewUrl).toBeNull();
  });

  it('sets search image and clears it', () => {
    const dummyBlob = new Blob(['data'], { type: 'image/png' });
    useMultimodalSearchStore.getState().setSearchImage(dummyBlob, 'blob:mock-url');

    expect(useMultimodalSearchStore.getState().searchImage).toBe(dummyBlob);
    expect(useMultimodalSearchStore.getState().searchImagePreviewUrl).toBe('blob:mock-url');

    useMultimodalSearchStore.getState().clearSearchImage();
    expect(useMultimodalSearchStore.getState().searchImage).toBeNull();
    expect(useMultimodalSearchStore.getState().searchImagePreviewUrl).toBeNull();
  });

  it('short-circuits executeSearch without calling engine when indexedCount is 0', async () => {
    vi.spyOn(indexStoreModule, 'getStoredEmbeddingCount').mockResolvedValue(0);
    const textSearchSpy = vi.spyOn(searchEngineModule, 'searchMultimodalByText');

    useMultimodalSearchStore.setState({ indexedCount: 0 });
    useMultimodalSearchStore.getState().setSearchQuery('ocean');
    await useMultimodalSearchStore.getState().executeSearch();

    expect(textSearchSpy).not.toHaveBeenCalled();
    expect(useMultimodalSearchStore.getState().results).toEqual([]);
    expect(useMultimodalSearchStore.getState().isSearching).toBe(false);
  });

  it('executes text search and updates results', async () => {
    vi.spyOn(searchEngineModule, 'searchMultimodalByText').mockResolvedValue(searchResponse);

    useMultimodalSearchStore.getState().setSearchQuery('sunset');
    await useMultimodalSearchStore.getState().executeSearch();

    expect(searchEngineModule.searchMultimodalByText).toHaveBeenCalledWith('sunset', {
      category: 'all',
      cachedQueryEmbedding: undefined,
    });
    expect(useMultimodalSearchStore.getState().results).toEqual(searchResponse.results);
    expect(useMultimodalSearchStore.getState().isSearching).toBe(false);
  });

  it('starts a fresh search when the dialog is reopened', async () => {
    vi.spyOn(searchEngineModule, 'searchMultimodalByText').mockResolvedValue(searchResponse);
    const { openModal, setSearchQuery, executeSearch, closeModal } = useMultimodalSearchStore.getState();
    openModal();
    setSearchQuery('sunset');
    await executeSearch();
    expect(useMultimodalSearchStore.getState().results).toHaveLength(1);

    closeModal();
    openModal();

    expect(useMultimodalSearchStore.getState()).toMatchObject({
      searchQuery: '',
      results: [],
      cachedQueryEmbedding: null,
      hasSearched: false,
      isSearching: false,
    });
  });

  it('ignores a search response from a previous opening', async () => {
    const pending = Promise.withResolvers<typeof searchResponse>();
    vi.spyOn(searchEngineModule, 'searchMultimodalByText').mockReturnValueOnce(pending.promise);
    const { openModal, setSearchQuery, executeSearch, closeModal } = useMultimodalSearchStore.getState();
    openModal();
    setSearchQuery('sunset');
    const search = executeSearch();
    expect(useMultimodalSearchStore.getState().isSearching).toBe(true);

    closeModal();
    openModal();
    pending.resolve(searchResponse);
    await search;

    expect(useMultimodalSearchStore.getState()).toMatchObject({
      isOpen: true,
      results: [],
      hasSearched: false,
      isSearching: false,
    });
  });

  it('maps a structured Gemini credential error to localized display text', async () => {
    vi.spyOn(searchEngineModule, 'searchMultimodalByText').mockRejectedValueOnce(
      new Error('{"error":{"code":400,"message":"API key not valid.","details":[{"reason":"API_KEY_INVALID"}]}}'),
    );
    const { setSearchQuery, executeSearch } = useMultimodalSearchStore.getState();
    setSearchQuery('sunset');
    await executeSearch();

    expect(useMultimodalSearchStore.getState()).toMatchObject({
      searchError: 'multimodalSearchKeyRejected',
      isSearching: false,
      results: [],
    });
  });

  it('executes image search when searchImage is set', async () => {
    const dummyBlob = new Blob(['img'], { type: 'image/png' });
    const mockResults = [
      {
        item: {
          id: 'img-res',
          name: 'similar.png',
          type: 'image/png',
          category: 'image' as const,
          embedding: [0.2],
          updatedAt: 1000,
        },
        similarity: 0.95,
      },
    ];

    vi.spyOn(searchEngineModule, 'searchMultimodalByImage').mockResolvedValue({
      results: mockResults,
      queryEmbedding: [0.2],
    });

    useMultimodalSearchStore.getState().setSearchImage(dummyBlob, 'blob:url');
    await useMultimodalSearchStore.getState().executeSearch();

    expect(searchEngineModule.searchMultimodalByImage).toHaveBeenCalledWith(dummyBlob, {
      category: 'all',
      cachedQueryEmbedding: undefined,
    });
    expect(useMultimodalSearchStore.getState().results).toEqual(mockResults);
  });

  it('executes combined search when both searchImage and searchQuery are set', async () => {
    const dummyBlob = new Blob(['img'], { type: 'image/png' });
    const mockResults = [
      {
        item: {
          id: 'combined-res',
          name: 'combo.png',
          type: 'image/png',
          category: 'image' as const,
          embedding: [0.3],
          updatedAt: 1000,
        },
        similarity: 0.98,
      },
    ];

    const combinedSpy = vi.spyOn(searchEngineModule, 'searchMultimodalCombined').mockResolvedValue({
      results: mockResults,
      queryEmbedding: [0.3],
    });

    useMultimodalSearchStore.getState().setSearchImage(dummyBlob, 'blob:url');
    useMultimodalSearchStore.getState().setSearchQuery('watercolor sunset');
    await useMultimodalSearchStore.getState().executeSearch();

    expect(combinedSpy).toHaveBeenCalledWith('watercolor sunset', dummyBlob, {
      category: 'all',
      cachedQueryEmbedding: undefined,
    });
    expect(useMultimodalSearchStore.getState().results).toEqual(mockResults);
  });

  it('reuses cached query embedding when changing categoryFilter', async () => {
    const textSearchSpy = vi.spyOn(searchEngineModule, 'searchMultimodalByText').mockResolvedValue({
      results: [],
      queryEmbedding: [0.11, 0.22, 0.33],
    });

    useMultimodalSearchStore.getState().setSearchQuery('mountain lake');
    await useMultimodalSearchStore.getState().executeSearch();

    expect(textSearchSpy).toHaveBeenCalledTimes(1);
    expect(textSearchSpy).toHaveBeenLastCalledWith('mountain lake', {
      category: 'all',
      cachedQueryEmbedding: undefined,
    });

    // Changing category filter should reuse the query embedding
    useMultimodalSearchStore.getState().setCategoryFilter('image');
    await vi.waitFor(() => {
      expect(textSearchSpy).toHaveBeenCalledTimes(2);
    });

    expect(textSearchSpy).toHaveBeenLastCalledWith('mountain lake', {
      category: 'image',
      cachedQueryEmbedding: [0.11, 0.22, 0.33],
    });
  });

  it('triggers indexing and updates progress', async () => {
    vi.spyOn(searchEngineModule, 'indexAllHistoricalItems').mockImplementation(async (onProgress) => {
      onProgress?.({
        total: 2,
        current: 1,
        phase: 'indexing',
        currentItemName: 'file1.png',
      });
      onProgress?.({
        total: 2,
        current: 2,
        phase: 'completed',
      });
      return { indexed: 2, skipped: 0, total: 2 };
    });
    vi.spyOn(indexStoreModule, 'getStoredEmbeddingCount').mockResolvedValue(2);

    await useMultimodalSearchStore.getState().triggerIndexing();

    expect(searchEngineModule.indexAllHistoricalItems).toHaveBeenCalled();
    expect(useMultimodalSearchStore.getState().isIndexing).toBe(false);
    expect(useMultimodalSearchStore.getState().indexedCount).toBe(2);
  });
});
