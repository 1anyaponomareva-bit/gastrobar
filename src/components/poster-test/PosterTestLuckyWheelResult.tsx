"use client";

import { formatWheelCooldownRemaining } from "@/lib/wheel";
import { useTranslation } from "@/lib/useTranslation";
import { PosterTestLuckyWheelPrizeNote } from "@/components/poster-test/PosterTestLuckyWheelPrizeNote";
import { useBonusScreen } from "@/components/BonusScreenContext";
import type { Bonus, BonusType } from "@/services/bonusService";
import {
  luckyWheelBonusTypeForPrize,
  luckyWheelWinIsCurrentlyActive,
  type LuckyWheelPrizeKind,
} from "@/lib/poster-test-auth/luckyWheelConfig";
import { usePosterTestWheelScope } from "@/components/poster-test/PosterTestWheelScopeContext";
import { syncPosterTestActiveBonus } from "@/lib/posterTestWheelClientReset";

export type PosterTestWinTicket = {
  publicId: string;
  confirmToken: string;
  prizeKind: string;
  createdAt: number;
  expiresAt: number;
  status: string;
  redeemed?: boolean;
  type?: string;
};

function ticketToBonus(win: PosterTestWinTicket): Bonus {
  const prizeKind = win.prizeKind as LuckyWheelPrizeKind;
  return {
    id: win.publicId,
    type: ((win.type as BonusType) || luckyWheelBonusTypeForPrize(prizeKind) || "wheel_tincture") as BonusType,
    title: win.prizeKind,
    productId: null,
    createdAt: win.createdAt,
    expiresAt: win.expiresAt,
    redeemed: Boolean(win.redeemed),
  };
}

function prizeTitleKey(kind: string | null | undefined, isLoss: boolean, segmentId?: string): string {
  if (isLoss) return segmentId === "no_bonus" ? "lucky_wheel_sector_no_bonus" : "lucky_wheel_sector_mimo";
  if (kind === "tincture") return "lucky_wheel_sector_tincture";
  if (kind === "beer") return "lucky_wheel_sector_beer";
  if (kind === "cocktail") return "lucky_wheel_sector_cocktail";
  if (kind === "discount_cocktail") return "lucky_wheel_sector_discount_cocktail";
  if (kind === "discount_tincture") return "lucky_wheel_sector_discount_tincture";
  if (kind === "jackpot") return "lucky_wheel_sector_jackpot";
  return "wheel_generic_win";
}

function statusKey(status: string): string {
  if (status === "redeemed") return "lucky_wheel_status_redeemed";
  if (status === "expired") return "lucky_wheel_status_expired";
  if (status === "cancelled") return "lucky_wheel_status_cancelled";
  return "lucky_wheel_status_active";
}

export function PosterTestLuckyWheelResult({
  isLoss,
  segmentId,
  win,
  msUntilNext,
  onClose,
  testMode = false,
  onSpinAgain,
}: {
  isLoss: boolean;
  segmentId?: string;
  win: PosterTestWinTicket | null;
  msUntilNext: number;
  onClose: () => void;
  testMode?: boolean;
  onSpinAgain?: () => void;
}) {
  const { t } = useTranslation();
  const { openBonusScreen } = useBonusScreen();
  const { scope } = usePosterTestWheelScope();
  const title = t(prizeTitleKey(win?.prizeKind, isLoss, segmentId));
  const canShowBartender = luckyWheelWinIsCurrentlyActive(win);

  const handleShowBartender = () => {
    if (!win || !canShowBartender) return;
    const bonus = ticketToBonus(win);
    syncPosterTestActiveBonus(bonus, scope?.activeBonusStorageKey);
    openBonusScreen(bonus);
    onClose();
  };

  return (
    <div className="w-full max-w-sm rounded-2xl bg-white/5 px-5 py-6 text-center text-white">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-200/80">
        {isLoss ? t("lucky_wheel_no_bonus_title") : t("you_won")}
      </p>
      <h2 className="mt-2 text-xl font-semibold">{title}</h2>
      {isLoss ? (
        <p className="mt-3 text-sm text-white/65">{t("lucky_wheel_no_bonus_body")}</p>
      ) : win ? (
        <div className="mt-4 space-y-3 text-left text-sm text-white/80">
          <p>
            {t("lucky_wheel_win_time")}: {new Date(win.createdAt).toLocaleString()}
          </p>
          <p>
            {t("lucky_wheel_expires")}: {new Date(win.expiresAt).toLocaleString()}
          </p>
          <p>
            {t("lucky_wheel_win_id")}: <span className="font-mono text-amber-200">{win.publicId}</span>
          </p>
          <p>
            {t("lucky_wheel_status")}: {t(statusKey(win.status))}
          </p>
          <PosterTestLuckyWheelPrizeNote prizeKind={win.prizeKind} />
          <p className="text-white/60">{t("lucky_wheel_redeem_place")}</p>
          {canShowBartender && win.confirmToken ? (
            <div className="flex justify-center rounded-2xl bg-white p-3">
              <img
                src={`/api/poster-test/wheel/win-qr?id=${encodeURIComponent(win.publicId)}&token=${encodeURIComponent(win.confirmToken)}`}
                alt={t("lucky_wheel_qr_alt")}
                className="h-40 w-40"
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {canShowBartender && win ? (
        <button
          type="button"
          onClick={handleShowBartender}
          className="mt-5 w-full rounded-full bg-amber-300 py-3 text-sm font-semibold text-black"
        >
          {t("show_to_bartender")}
        </button>
      ) : null}
      {!testMode && msUntilNext > 0 ? (
        <p className="mt-4 font-mono text-lg text-amber-200">{formatWheelCooldownRemaining(msUntilNext)}</p>
      ) : null}
      {testMode && onSpinAgain ? (
        <button
          type="button"
          onClick={onSpinAgain}
          className="mt-5 w-full rounded-full bg-amber-300 py-3 text-sm font-semibold text-black"
        >
          {t("poster_test_wheel_spin_again")}
        </button>
      ) : null}
      <button
        type="button"
        onClick={onClose}
        className="mt-5 w-full rounded-full border border-amber-400/50 py-3 text-sm font-semibold text-amber-200"
      >
        {t("close")}
      </button>
    </div>
  );
}
