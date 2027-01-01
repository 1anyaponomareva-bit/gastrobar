import { HAS_PLAYED_BEFORE_KEY, WHEEL_STORAGE_KEY } from "@/lib/wheel";
import type { WheelStorageKeys } from "@/lib/wheel";

const ACTIVE_BONUS_KEY = "activeBonus";

export type PosterTestWheelScope = {
  wheelStorageKeys: WheelStorageKeys;
  activeBonusStorageKey: string;
};

export function getPosterTestWheelScope(userId: string): PosterTestWheelScope {
  const suffix = `_pt_${userId}`;
  return {
    wheelStorageKeys: {
      wheel: `${WHEEL_STORAGE_KEY}${suffix}`,
      hasPlayed: `${HAS_PLAYED_BEFORE_KEY}${suffix}`,
    },
    activeBonusStorageKey: `${ACTIVE_BONUS_KEY}${suffix}`,
  };
}

export function posterTestUserCanSpinWheel(user: { id?: string } | null): boolean {
  return Boolean(user);
}

export const POSTER_TEST_ACTIVE_BONUS_PREFIX = `${ACTIVE_BONUS_KEY}_pt_`;

/** BonusShowScreen can sit outside React scope; recover the guest prize key from storage. */
export function findPosterTestActiveBonusStorageKey(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(POSTER_TEST_ACTIVE_BONUS_PREFIX)) return key;
    }
  } catch {
    return undefined;
  }
  return undefined;
}
