"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { Bonus } from "@/services/bonusService";
import {
  getBonusStatus,
  getCurrentBonus,
  redeemBonus,
  formatRemainingTime,
  isBonusExpired,
  removeActiveBonus,
} from "@/services/bonusService";
import { bonusDisplayTitleT, bonusDisplayDescriptionT } from "@/lib/bonusCopyI18n";
import type { BonusTypeKey } from "@/lib/bonusCopy";
import { useTranslation } from "@/lib/useTranslation";
import { useActiveBonusStorageKey } from "@/components/ActiveBonusStorageKeyContext";
import { PosterTestLuckyWheelPrizeNote } from "@/components/poster-test/PosterTestLuckyWheelPrizeNote";
import { isPosterTestPath } from "@/lib/posterTestRoutes";
import {
  findPosterTestActiveBonusStorageKey,
  getPosterTestWheelScope,
} from "@/lib/posterTestWheelScope";
import {
  luckyWheelPrizeDrinkRuleKey,
  luckyWheelPrizeKindFromBonusType,
} from "@/lib/poster-test-auth/luckyWheelPrizeDrinks";

const HOLD_DURATION_MS = 1800; // 1.8 сек long press
const MODAL_CLICK_GUARD_MS = 500;

type Props = { bonus: Bonus; onClose: () => void };

function resolveBonusStorageKey(contextKey?: string): string | undefined {
  if (contextKey) return contextKey;
  return findPosterTestActiveBonusStorageKey();
}

export function BonusShowScreen({ bonus: initialBonus, onClose }: Props) {
  const { t, lang } = useTranslation();
  const contextStorageKey = useActiveBonusStorageKey();
  const [bonus, setBonus] = useState(initialBonus);
  const [posterTestPage, setPosterTestPage] = useState(false);
  const [activeBonusStorageKey, setActiveBonusStorageKey] = useState<string | undefined>(() =>
    resolveBonusStorageKey(contextStorageKey),
  );
  const status = getBonusStatus(bonus);
  const title = bonusDisplayTitleT(t, bonus.type as BonusTypeKey, bonus.productId ?? null, lang);
  const posterTestPrize = posterTestPage ? luckyWheelPrizeKindFromBonusType(bonus.type) : null;
  const posterTestPrizeRule = luckyWheelPrizeDrinkRuleKey(posterTestPrize);
  const description = posterTestPrizeRule
    ? t(posterTestPrizeRule)
    : bonusDisplayDescriptionT(t, bonus.type as BonusTypeKey, bonus.productId ?? null, lang);
  const statusLabel =
    status === "active" ? t("bonus_status_active") : status === "redeemed" ? t("bonus_status_redeemed") : t("bonus_status_expired");
  const [holdProgress, setHoldProgress] = useState(0);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdCompletedRef = useRef(false);
  const ignoreModalCloseUntilRef = useRef(0);

  const isActive = status === "active";
  const isPosterTestBonus = Boolean(activeBonusStorageKey?.includes("_pt_") || posterTestPage);

  useEffect(() => {
    setPosterTestPage(isPosterTestPath(window.location.pathname));
  }, []);

  useEffect(() => {
    const resolved = resolveBonusStorageKey(contextStorageKey);
    if (resolved) {
      setActiveBonusStorageKey(resolved);
      return;
    }
    if (!isPosterTestPath(window.location.pathname)) return;
    let cancelled = false;
    void fetch("/api/poster-test/auth/session", { cache: "no-store", credentials: "same-origin" })
      .then((response) => response.json())
      .then((data: { success?: boolean; user?: { id?: string } | null }) => {
        if (cancelled || !data.success || !data.user?.id) return;
        setActiveBonusStorageKey(getPosterTestWheelScope(data.user.id).activeBonusStorageKey);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [contextStorageKey]);

  useEffect(() => {
    const current = getCurrentBonus(activeBonusStorageKey);
    if (current && current.id === bonus.id) setBonus(current);
  }, [activeBonusStorageKey, bonus.id]);

  // Live timer из bonus.expiresAt (после reload таймер продолжает корректно)
  useEffect(() => {
    const tick = () => {
      const current = getCurrentBonus(activeBonusStorageKey);
      if (current && current.id === bonus.id) setBonus(current);
      if (isBonusExpired(initialBonus)) removeActiveBonus(activeBonusStorageKey);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [activeBonusStorageKey, initialBonus.expiresAt, initialBonus.id, bonus.id]);

  const stopHoldTimer = useCallback(() => {
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartRef.current = null;
  }, []);

  const cancelHold = useCallback(() => {
    if (holdCompletedRef.current) return;
    stopHoldTimer();
    setHoldProgress(0);
  }, [stopHoldTimer]);

  const completeHold = useCallback(() => {
    holdCompletedRef.current = true;
    stopHoldTimer();
    setHoldProgress(1);
    ignoreModalCloseUntilRef.current = Date.now() + MODAL_CLICK_GUARD_MS;
    setRedeemError(null);
    setShowConfirmModal(true);
  }, [stopHoldTimer]);

  const startHold = useCallback(() => {
    if (!isActive || status !== "active" || redeeming) return;
    holdCompletedRef.current = false;
    stopHoldTimer();
    setHoldProgress(0);
    holdStartRef.current = Date.now();
    holdTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - (holdStartRef.current ?? 0);
      const p = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(p);
      if (p >= 1) completeHold();
    }, 50);
  }, [completeHold, isActive, redeeming, status, stopHoldTimer]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    };
  }, []);

  const closeConfirmModal = useCallback(() => {
    if (Date.now() < ignoreModalCloseUntilRef.current) return;
    if (redeeming) return;
    holdCompletedRef.current = false;
    setHoldProgress(0);
    setShowConfirmModal(false);
  }, [redeeming]);

  const handleConfirmRedeem = useCallback(async () => {
    if (redeeming) return;
    setRedeeming(true);
    setRedeemError(null);
    try {
      if (isPosterTestBonus) {
        const response = await fetch("/api/poster-test/wheel/redeem", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ bonusId: bonus.id }),
        });
        const data = (await response.json().catch(() => null)) as
          | { success?: boolean; error?: string; message?: string }
          | null;
        if (!response.ok || !data?.success) {
          setRedeemError(data?.message || t("bonus_redeem_failed"));
          return;
        }
      }
      redeemBonus(bonus.id, activeBonusStorageKey);
      const current = getCurrentBonus(activeBonusStorageKey);
      if (current) setBonus(current);
      else setBonus((prev) => ({ ...prev, redeemed: true }));
      holdCompletedRef.current = false;
      setHoldProgress(0);
      setShowConfirmModal(false);
    } catch {
      setRedeemError(t("bonus_redeem_failed"));
    } finally {
      setRedeeming(false);
    }
  }, [activeBonusStorageKey, bonus.id, isPosterTestBonus, redeeming, t]);

  const isHolding = holdProgress > 0 && holdProgress < 1;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[1200] flex min-h-0 flex-col bg-[#0b0b0b]"
      style={{
        minHeight: "100dvh",
        background:
          "radial-gradient(ellipse 80% 60% at 50% 35%, rgba(30,26,20,0.6) 0%, #0b0b0b 60%)",
      }}
    >
      {/* Верх: закрыть — в потоке, не absolute */}
      <div
        className="flex shrink-0 justify-end px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top,0px))]"
      >
        <button
          type="button"
          onClick={onClose}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white"
          aria-label={t("close")}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Карточка + кнопки сразу под жёлтой рамкой */}
      <div
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain px-4"
        style={{
          paddingBottom: "max(1rem, calc(env(safe-area-inset-bottom, 0px) + 12px))",
        }}
      >
        <div className="mx-auto w-full max-w-sm">
          <div
            className="relative w-full rounded-3xl border border-amber-500/40 px-5 py-5 shadow-[0_0_48px_rgba(212,175,55,0.08)] sm:px-6 sm:py-6"
            style={{
              background:
                "linear-gradient(180deg, rgba(26,24,22,0.95) 0%, rgba(15,14,13,0.98) 100%)",
            }}
          >
            <p className="text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-500/75">
              {t("bonus_label")}
            </p>
            <h1 className="mt-2 text-center text-xl font-bold leading-snug text-white sm:text-2xl">
              {title}
            </h1>
            <p className="mt-2 text-center text-sm text-white/55">
              {t("bonus_card_show_bartender")}
            </p>

            <p className="mt-3 text-center text-[15px] leading-relaxed text-white/78">
              {description}
            </p>
            {posterTestPrize ? (
              <div className="mt-2 text-center">
                <PosterTestLuckyWheelPrizeNote prizeKind={posterTestPrize} showRule={false} />
              </div>
            ) : null}
            <p className="mt-1.5 text-center text-xs text-amber-500/70">
              {t("bonus_card_valid")}
            </p>

            {isActive && (
              <p className="mt-3 text-center font-mono text-2xl tabular-nums text-amber-400/95">
                {t("remaining_prefix")} {formatRemainingTime(initialBonus.expiresAt)}
              </p>
            )}

            <div className="mt-4 rounded-2xl border border-amber-500/35 bg-black/50 px-4 py-4">
              <p className="text-center text-[10px] uppercase tracking-widest text-white/50">
                {t("code_bonus")}
              </p>
              <p className="mt-1.5 text-center font-mono text-3xl font-bold tracking-[0.25em] text-amber-400">
                {bonus.id}
              </p>
            </div>

            <div className="mt-4 flex justify-center">
              <span
                className={`inline-flex rounded-full px-5 py-2 text-sm font-semibold ${
                  status === "active"
                    ? "bg-amber-500/20 text-amber-400"
                    : status === "redeemed"
                      ? "bg-white/10 text-white/50"
                      : "bg-red-950/40 text-red-400/90"
                }`}
              >
                {statusLabel}
              </span>
            </div>

            {status === "redeemed" && (
              <p className="mt-3 text-center text-sm text-white/40">{t("bonus_redeemed_note")}</p>
            )}

            {status === "expired" && (
              <p className="mt-3 text-center text-sm text-white/40">{t("bonus_time_expired")}</p>
            )}
          </div>

          {/* Сразу под карточкой: отступ от жёлтой рамки, закрыть, блок персонала */}
          <div className="mt-3 flex w-full flex-col gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full border border-amber-500/45 bg-transparent py-3 text-sm font-semibold text-amber-400"
            >
              {t("close")}
            </button>

            {isActive ? (
              <div className="flex flex-col gap-2">
                <div
                  role="button"
                  tabIndex={0}
                  className="relative w-full overflow-hidden rounded-xl border border-white/15 bg-white/5 py-2.5 select-none touch-none"
                  onPointerDown={(event) => {
                    if (event.button !== 0) return;
                    event.preventDefault();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    startHold();
                  }}
                  onPointerUp={cancelHold}
                  onPointerCancel={cancelHold}
                  onContextMenu={(event) => event.preventDefault()}
                  aria-label={t("aria_redeem_hold")}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-amber-500/25 transition-[width] duration-75"
                    style={{ width: `${holdProgress * 100}%` }}
                  />
                  <p className="relative z-10 text-center text-sm font-medium text-white/75">
                    {isHolding ? t("hold_wait") : t("hold_redeem")}
                  </p>
                </div>
                <p className="text-center text-[10px] font-semibold uppercase tracking-wider text-white/40">
                  {t("for_staff")}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Модал подтверждения погашения */}
      <AnimatePresence>
        {showConfirmModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1300] flex items-end justify-center bg-black/70 p-4"
            style={{
              paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))",
            }}
            onClick={closeConfirmModal}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="w-full max-w-sm rounded-2xl border border-amber-500/30 bg-[#141414] p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-center text-lg font-semibold text-white">
                {t("redeem_confirm_title")}
              </h3>
              <p className="mt-2 text-center text-sm text-white/60">
                {t("redeem_confirm_text")}
              </p>
              {redeemError ? (
                <p className="mt-3 text-center text-sm text-red-300">{redeemError}</p>
              ) : null}
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={closeConfirmModal}
                  disabled={redeeming}
                  className="flex-1 rounded-full border border-white/25 py-3 font-semibold text-white/90 disabled:opacity-50"
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmRedeem()}
                  disabled={redeeming}
                  className="flex-1 rounded-full bg-amber-500 py-3 font-semibold text-black disabled:opacity-60"
                >
                  {redeeming ? t("bonus_redeeming") : t("confirm")}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
