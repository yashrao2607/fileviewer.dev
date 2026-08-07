import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  allows,
  limitFor,
  type Tier,
  type TierFeatures,
  tierFromLicence,
} from '@/lib/premium/tiers';
import { durableStorage } from '@/lib/storage/durableStorage';

interface PremiumStore {
  tier: Tier;
  licenceKey: string | null;
  /** Whether usage statistics are collected on this device. */
  analyticsEnabled: boolean;

  /** Apply a licence key. Returns false when the key is malformed. */
  activate: (key: string) => boolean;
  deactivate: () => void;
  setAnalyticsEnabled: (enabled: boolean) => void;
  can: (feature: keyof TierFeatures) => boolean;
  limit: (feature: keyof TierFeatures) => number;
}

/**
 * Licence state.
 *
 * Analytics default to off. Collection is local-only and never leaves the
 * device, but "we only keep it here" is still a claim the user should get to
 * accept rather than discover.
 */
export const usePremiumStore = create<PremiumStore>()(
  persist(
    (set, get) => ({
      tier: 'free',
      licenceKey: null,
      analyticsEnabled: false,

      activate: (key) => {
        const tier = tierFromLicence(key);
        if (!tier) return false;
        set({ tier, licenceKey: key.trim().toUpperCase() });
        return true;
      },

      deactivate: () => set({ tier: 'free', licenceKey: null }),

      setAnalyticsEnabled: (enabled) => set({ analyticsEnabled: enabled }),

      can: (feature) => allows(get().tier, feature),
      limit: (feature) => limitFor(get().tier, feature),
    }),
    {
      name: 'fileview-licence',
      // IndexedDB rather than the localStorage default: Safari deletes
      // localStorage after seven days without a visit, which is what was
      // losing returning users their work. Reads migrate the old value.
      storage: createJSONStorage(() => durableStorage),
      version: 1,
      partialize: (state) => ({
        tier: state.tier,
        licenceKey: state.licenceKey,
        analyticsEnabled: state.analyticsEnabled,
      }),
    },
  ),
);

export const getPremiumStore = (): PremiumStore => usePremiumStore.getState();
