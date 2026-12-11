import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createSyncedPersist } from './syncedPersist';

const HISTORY_PRIVACY_STORAGE_KEY = 'all_model_chat_history_privacy_v1';
const { storage, sync } = createSyncedPersist(HISTORY_PRIVACY_STORAGE_KEY);

interface HistoryPrivacyState {
  isEnabled: boolean;
  setIsEnabled: (isEnabled: boolean) => void;
}

export const useHistoryPrivacyStore = create<HistoryPrivacyState>()(
  persist(
    (set) => ({
      isEnabled: false,
      setIsEnabled: (isEnabled) => set({ isEnabled }),
    }),
    {
      name: HISTORY_PRIVACY_STORAGE_KEY,
      storage: createJSONStorage(() => storage),
      partialize: ({ isEnabled }) => ({ isEnabled }),
      merge: (persisted, current) => ({
        ...current,
        isEnabled: (persisted as Partial<HistoryPrivacyState> | undefined)?.isEnabled === true,
      }),
    },
  ),
);

sync(useHistoryPrivacyStore);
