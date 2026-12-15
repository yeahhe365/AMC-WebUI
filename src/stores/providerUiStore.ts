import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  ConnectionHealthProbeResult,
  LatencyGrade,
  ModelProbeResult,
} from '@/utils/third-party/thirdPartyDiagnostics';
import { createSyncedPersist } from './syncedPersist';

export type ProviderListFilterMode = 'all' | 'enabled' | 'disabled' | 'presets';

// Preserve the key used by existing settings for the Gemini catalog.
export const GEMINI_PROVIDER_UI_ID = 'gemini';

export interface GeminiKeyTestResult {
  status: 'success' | 'error';
  latencyMs: number;
  messageKey?: string;
}

export interface GeminiTestResult {
  modelId: string;
  status: 'success' | 'partial' | 'error';
  latencyMs: number | null;
  grade: LatencyGrade | null;
  message: string | null;
  messageKey?: string;
  keyResults?: GeminiKeyTestResult[];
}

// A request across multiple Gemini keys has a single outcome but no single latency.
export type StoredModelProbeResult =
  | ModelProbeResult
  | { connectionId: string; modelId: string; timestamp: number; status: GeminiTestResult['status']; latencyMs: null };

const PROVIDER_UI_STORE_STORAGE_KEY = 'all_model_chat_provider_ui_v1';
const { storage: providerUiSyncedStorage } = createSyncedPersist(PROVIDER_UI_STORE_STORAGE_KEY, {
  debounceMs: 150,
  enableCrossTabSync: false,
});

export interface ProviderUiState {
  selectedConnectionId: string | null;
  listFilterMode: ProviderListFilterMode;
  listSearchQuery: string;
  groupsCollapsedByConnection: Record<string, Record<string, boolean>>;
  modelSearchByConnection: Record<string, string>;
  isModelSearchOpenByConnection: Record<string, boolean>;
  isBatchModeByConnection: Record<string, boolean>;
  modelProbeResultsByConnection: Record<string, Record<string, StoredModelProbeResult>>;
  healthResultByConnection: Record<string, ConnectionHealthProbeResult>;
  probeRevisionByConnection: Record<string, symbol>;
  geminiTestModelId: string | null;
  geminiTestResult: GeminiTestResult | null;
}

export interface ProviderUiActions {
  setSelectedConnectionId: (id: string | null) => void;
  setListFilterMode: (mode: ProviderListFilterMode) => void;
  setListSearchQuery: (query: string) => void;
  setGroupCollapsed: (connectionId: string, groupKey: string, collapsed: boolean) => void;
  toggleGroupCollapse: (connectionId: string, groupKey: string) => void;
  setAllGroupsCollapsed: (connectionId: string, collapsedRecord: Record<string, boolean>) => void;
  setModelSearch: (connectionId: string, search: string) => void;
  setIsModelSearchOpen: (connectionId: string, isOpen: boolean) => void;
  setIsBatchMode: (connectionId: string, isBatch: boolean) => void;
  setModelProbeResult: (connectionId: string, modelId: string, result: ModelProbeResult) => void;
  setModelProbeResults: (connectionId: string, results: Record<string, ModelProbeResult>) => void;
  clearModelProbeResults: (connectionId: string) => void;
  setConnectionHealthResult: (connectionId: string, result: ConnectionHealthProbeResult | null) => void;
  invalidateConnectionProbes: (connectionId: string) => void;
  setGeminiTestModelId: (modelId: string) => void;
  setGeminiTestResult: (result: GeminiTestResult | null) => void;
  cleanupConnectionUi: (connectionId: string) => void;
  resetProviderUiState: () => void;
}

const DEFAULT_PROVIDER_UI_STATE: ProviderUiState = {
  selectedConnectionId: null,
  listFilterMode: 'all',
  listSearchQuery: '',
  groupsCollapsedByConnection: {},
  modelSearchByConnection: {},
  isModelSearchOpenByConnection: {},
  isBatchModeByConnection: {},
  modelProbeResultsByConnection: {},
  healthResultByConnection: {},
  probeRevisionByConnection: {},
  geminiTestModelId: null,
  geminiTestResult: null,
};

function withModelProbe(state: ProviderUiState, connectionId: string, modelId: string, result: StoredModelProbeResult) {
  return {
    modelProbeResultsByConnection: {
      ...state.modelProbeResultsByConnection,
      [connectionId]: { ...state.modelProbeResultsByConnection[connectionId], [modelId]: result },
    },
  };
}

export const useProviderUiStore = create<ProviderUiState & ProviderUiActions>()(
  persist(
    (set) => ({
      ...DEFAULT_PROVIDER_UI_STATE,

      setSelectedConnectionId: (id) => set({ selectedConnectionId: id }),

      setListFilterMode: (mode) => set({ listFilterMode: mode }),

      setListSearchQuery: (query) => set({ listSearchQuery: query }),

      setGroupCollapsed: (connectionId, groupKey, collapsed) =>
        set((state) => {
          const current = state.groupsCollapsedByConnection[connectionId] || {};
          return {
            groupsCollapsedByConnection: {
              ...state.groupsCollapsedByConnection,
              [connectionId]: {
                ...current,
                [groupKey]: collapsed,
              },
            },
          };
        }),

      toggleGroupCollapse: (connectionId, groupKey) =>
        set((state) => {
          const current = state.groupsCollapsedByConnection[connectionId] || {};
          return {
            groupsCollapsedByConnection: {
              ...state.groupsCollapsedByConnection,
              [connectionId]: {
                ...current,
                [groupKey]: !current[groupKey],
              },
            },
          };
        }),

      setAllGroupsCollapsed: (connectionId, collapsedRecord) =>
        set((state) => ({
          groupsCollapsedByConnection: {
            ...state.groupsCollapsedByConnection,
            [connectionId]: collapsedRecord,
          },
        })),

      setModelSearch: (connectionId, search) =>
        set((state) => ({
          modelSearchByConnection: {
            ...state.modelSearchByConnection,
            [connectionId]: search,
          },
        })),

      setIsModelSearchOpen: (connectionId, isOpen) =>
        set((state) => ({
          isModelSearchOpenByConnection: {
            ...state.isModelSearchOpenByConnection,
            [connectionId]: isOpen,
          },
        })),

      setIsBatchMode: (connectionId, isBatch) =>
        set((state) => ({
          isBatchModeByConnection: {
            ...state.isBatchModeByConnection,
            [connectionId]: isBatch,
          },
        })),

      setModelProbeResult: (connectionId, modelId, result) =>
        set((state) => withModelProbe(state, connectionId, modelId, result)),

      setModelProbeResults: (connectionId, results) =>
        set((state) => ({
          modelProbeResultsByConnection: {
            ...state.modelProbeResultsByConnection,
            [connectionId]: results,
          },
        })),

      clearModelProbeResults: (connectionId) =>
        set((state) => {
          const next = { ...state.modelProbeResultsByConnection };
          delete next[connectionId];
          return { modelProbeResultsByConnection: next };
        }),

      setConnectionHealthResult: (connectionId, result) =>
        set((state) => {
          const next = { ...state.healthResultByConnection };
          if (result) {
            next[connectionId] = result;
          } else {
            delete next[connectionId];
          }
          return {
            healthResultByConnection: next,
            ...(result?.modelId && result.connectionId === connectionId && !result.skipped
              ? withModelProbe(state, connectionId, result.modelId, result)
              : {}),
          };
        }),

      invalidateConnectionProbes: (connectionId) =>
        set((state) => {
          const healthResultByConnection = { ...state.healthResultByConnection };
          const modelProbeResultsByConnection = { ...state.modelProbeResultsByConnection };
          delete healthResultByConnection[connectionId];
          delete modelProbeResultsByConnection[connectionId];
          return {
            healthResultByConnection,
            modelProbeResultsByConnection,
            probeRevisionByConnection: { ...state.probeRevisionByConnection, [connectionId]: Symbol() },
            ...(connectionId === GEMINI_PROVIDER_UI_ID ? { geminiTestResult: null } : {}),
          };
        }),

      setGeminiTestModelId: (modelId) => set({ geminiTestModelId: modelId }),

      setGeminiTestResult: (result) =>
        set((state) => {
          if (!result) return { geminiTestResult: null };
          const { modelId, status, latencyMs, grade } = result;
          const probe = { connectionId: GEMINI_PROVIDER_UI_ID, modelId, timestamp: Date.now() };
          const summary: StoredModelProbeResult =
            status !== 'partial' && latencyMs != null && grade
              ? { ...probe, status, latencyMs, grade }
              : { ...probe, status, latencyMs: null };
          return { geminiTestResult: result, ...withModelProbe(state, GEMINI_PROVIDER_UI_ID, modelId, summary) };
        }),

      cleanupConnectionUi: (connectionId) =>
        set((state) => {
          const nextGroups = { ...state.groupsCollapsedByConnection };
          delete nextGroups[connectionId];

          const nextModelSearch = { ...state.modelSearchByConnection };
          delete nextModelSearch[connectionId];

          const nextIsModelSearchOpen = { ...state.isModelSearchOpenByConnection };
          delete nextIsModelSearchOpen[connectionId];

          const nextBatchMode = { ...state.isBatchModeByConnection };
          delete nextBatchMode[connectionId];

          const nextProbeResults = { ...state.modelProbeResultsByConnection };
          delete nextProbeResults[connectionId];

          const nextHealthResult = { ...state.healthResultByConnection };
          delete nextHealthResult[connectionId];

          return {
            groupsCollapsedByConnection: nextGroups,
            modelSearchByConnection: nextModelSearch,
            isModelSearchOpenByConnection: nextIsModelSearchOpen,
            isBatchModeByConnection: nextBatchMode,
            modelProbeResultsByConnection: nextProbeResults,
            healthResultByConnection: nextHealthResult,
            selectedConnectionId: state.selectedConnectionId === connectionId ? null : state.selectedConnectionId,
          };
        }),

      resetProviderUiState: () => set(DEFAULT_PROVIDER_UI_STATE),
    }),
    {
      name: PROVIDER_UI_STORE_STORAGE_KEY,
      storage: createJSONStorage(() => providerUiSyncedStorage),
      partialize: (state) => ({
        selectedConnectionId: state.selectedConnectionId,
        listFilterMode: state.listFilterMode,
        listSearchQuery: state.listSearchQuery,
        groupsCollapsedByConnection: state.groupsCollapsedByConnection,
        modelSearchByConnection: state.modelSearchByConnection,
        isModelSearchOpenByConnection: state.isModelSearchOpenByConnection,
        isBatchModeByConnection: state.isBatchModeByConnection,
        modelProbeResultsByConnection: state.modelProbeResultsByConnection,
        healthResultByConnection: state.healthResultByConnection,
        geminiTestModelId: state.geminiTestModelId,
        geminiTestResult: state.geminiTestResult,
      }),
    },
  ),
);
