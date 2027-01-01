import {
  effectiveLuckyWheelWinStatus,
  luckyWheelWinIsCurrentlyActive,
  type LuckyWheelWinStatus,
} from "@/lib/poster-test-auth/luckyWheelConfig";

export type LuckyWheelGuestWinLike = {
  status?: string | null;
  expiresAt?: number | null;
  redeemed?: boolean;
} | null;

/**
 * Opening the wheel may show the current unexpired prize ticket.
 * Expired or redeemed wins must not come back as a current win.
 */
export function posterTestWheelShouldShowStoredWinTicket(input: {
  testMode?: boolean;
  activeWin?: LuckyWheelGuestWinLike;
  nowMs?: number;
}): boolean {
  if (input.testMode) return false;
  return luckyWheelWinIsCurrentlyActive(input.activeWin, input.nowMs);
}

export function posterTestWheelLatestWinStatusForGuest(
  win: LuckyWheelGuestWinLike,
  nowMs = Date.now(),
): LuckyWheelWinStatus | null {
  if (!win) return null;
  if (win.redeemed) return "redeemed";
  return effectiveLuckyWheelWinStatus(win.status, win.expiresAt, nowMs);
}
