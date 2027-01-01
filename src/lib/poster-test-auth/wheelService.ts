import type { Bonus } from "@/services/bonusService";
import {
  executeLuckyWheelSpin,
  getLuckyWheelStatus,
  lookupLuckyWheelWin,
  redeemLuckyWheelWin,
  resetLuckyWheelForTester,
  winViewToBonus,
  type LuckyWheelOutcome,
} from "@/lib/poster-test-auth/luckyWheelService";

export type PosterTestWheelStatus = {
  canSpin: boolean;
  msUntilNextSpin: number;
  activeBonus: Bonus | null;
  playedBefore: boolean;
  promotionOpen: boolean;
  bonusHoursOpen: boolean;
  lastResult: LuckyWheelOutcome | null;
  latestWinStatus: string | null;
  activeWin: ReturnType<typeof winViewToBonus> extends infer _T ? import("@/lib/poster-test-auth/luckyWheelService").LuckyWheelWinView | null : never;
};

export async function getPosterTestWheelStatus(
  userId: string,
  options?: { testMode?: boolean },
): Promise<PosterTestWheelStatus | null> {
  const status = await getLuckyWheelStatus(userId, options);
  if (!status) return null;
  return {
    canSpin: status.canSpin,
    msUntilNextSpin: status.msUntilNextSpin,
    activeBonus: winViewToBonus(status.activeWin),
    playedBefore: Boolean(status.lastResult),
    promotionOpen: status.promotionOpen,
    bonusHoursOpen: status.bonusHoursOpen,
    lastResult: status.lastResult,
    latestWinStatus: status.latestWin
      ? (status.activeWin ? "active" : status.latestWin.status)
      : null,
    activeWin: status.activeWin,
  };
}

export type PosterTestWheelSpinResult =
  | {
      ok: true;
      outcome: LuckyWheelOutcome;
      bonus: Bonus | null;
      canSpin: boolean;
      msUntilNextSpin: number;
    }
  | {
      ok: false;
      code: "cooldown" | "inactive" | "db_error";
      msUntilNextSpin: number;
      lastResult?: LuckyWheelOutcome | null;
    };

export async function executePosterTestWheelSpin(
  userId: string,
  requestId?: string | null,
  options?: { testMode?: boolean },
): Promise<PosterTestWheelSpinResult> {
  const result = await executeLuckyWheelSpin(userId, requestId, options);
  if (!result.ok) return result;
  return {
    ok: true,
    outcome: result.outcome,
    bonus: result.bonus,
    canSpin: options?.testMode === true,
    msUntilNextSpin: result.msUntilNextSpin,
  };
}

export function guestWheelWinRedeemBlockReason(
  win: Record<string, unknown> | null,
  userId: string,
  nowMs = Date.now(),
): string | null {
  if (!win || String(win.user_id) !== userId) return "not_found";
  const status = String(win.status ?? "");
  if (status === "redeemed") return "already_redeemed";
  const expiresAtMs = Date.parse(String(win.expires_at ?? ""));
  if (status === "expired" || !Number.isFinite(expiresAtMs) || expiresAtMs <= nowMs) {
    return "expired";
  }
  if (status !== "active") return "not_active";
  return null;
}

export async function redeemPosterTestWheelBonus(
  userId: string,
  bonusId: string,
): Promise<{ ok: true } | { ok: false; code: string }> {
  const win = await lookupLuckyWheelWin(bonusId);
  const blocked = guestWheelWinRedeemBlockReason(win, userId);
  if (blocked) {
    return { ok: false, code: blocked };
  }

  const publicId = String(win?.public_id ?? bonusId);
  const result = await redeemLuckyWheelWin({
    publicId,
    token: String(win?.confirm_token ?? ""),
    staffId: userId,
    visitKind: "unknown",
    visitReason: "unspecified",
  });
  if (!result.ok) {
    return { ok: false, code: result.code ?? "redeem_failed" };
  }
  return { ok: true };
}

export async function resetPosterTestWheel(userId: string): Promise<boolean> {
  return resetLuckyWheelForTester(userId);
}
