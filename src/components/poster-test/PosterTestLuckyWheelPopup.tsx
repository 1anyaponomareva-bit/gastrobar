"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PosterTestLuckyWheel } from "@/components/poster-test/PosterTestLuckyWheel";
import {
  PosterTestLuckyWheelResult,
  type PosterTestWinTicket,
} from "@/components/poster-test/PosterTestLuckyWheelResult";
import { MenuChooserLanguageFlags } from "@/components/MenuChooserLanguageFlags";
import { formatWheelCooldownRemaining } from "@/lib/wheel";
import { luckyWheelResolveSegmentIndex } from "@/lib/poster-test-auth/luckyWheelEngine";
import { useTranslation } from "@/lib/useTranslation";
import { PosterTestWheelTestResetButton } from "@/components/poster-test/PosterTestWheelTestResetButton";
import { usePosterTestAuth } from "@/components/poster-test/PosterTestAuthProvider";

type View = "wheel" | "result";

type Outcome = {
  segmentIndex: number;
  segmentId: string;
  prizeKind: string | null;
  isLoss: boolean;
  win: PosterTestWinTicket | null;
};

type StatusResponse = {
  success: boolean;
  canSpin?: boolean;
  msUntilNextSpin?: number;
  promotionOpen?: boolean;
  lastResult?: Outcome | null;
  activeBonus?: PosterTestWinTicket | null;
  latestWinStatus?: string | null;
  testMode?: boolean;
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onStatusChange?: () => void;
  testMode?: boolean;
  onTestReset?: () => void | Promise<void>;
};

export function PosterTestLuckyWheelPopup({
  isOpen,
  onClose,
  onStatusChange,
  testMode = false,
  onTestReset,
}: Props) {
  const { t } = useTranslation();
  const { user } = usePosterTestAuth();
  const [view, setView] = useState<View>("wheel");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [spinSession, setSpinSession] = useState<{ id: number; segmentIndex: number; segmentId: string } | null>(null);
  const [spinActive, setSpinActive] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [allowedToSpin, setAllowedToSpin] = useState(false);
  const [msUntilNext, setMsUntilNext] = useState(0);
  const [promotionOpen, setPromotionOpen] = useState(true);
  const [latestWinStatus, setLatestWinStatus] = useState<string | null>(null);
  const [activeWin, setActiveWin] = useState<PosterTestWinTicket | null>(null);
  const [lastResult, setLastResult] = useState<Outcome | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [resetting, setResetting] = useState(false);
  const sessionIdRef = useRef(0);
  const onStatusChangeRef = useRef(onStatusChange);
  const onCloseRef = useRef(onClose);
  onStatusChangeRef.current = onStatusChange;
  onCloseRef.current = onClose;

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const response = await fetch("/api/poster-test/wheel", { cache: "no-store" });
      const data = (await response.json()) as StatusResponse;
      if (data.success) {
        setAllowedToSpin(Boolean(data.canSpin));
        setMsUntilNext(data.msUntilNextSpin ?? 0);
        setPromotionOpen(data.promotionOpen !== false);
        setLatestWinStatus(data.latestWinStatus ?? data.activeBonus?.status ?? null);
        setActiveWin(data.activeBonus ?? null);
        setLastResult(data.lastResult ?? null);
        if (data.testMode) setAllowedToSpin(true);
        if (!data.canSpin && data.lastResult && !spinActive) {
          setOutcome(data.lastResult);
        }
      }
    } finally {
      setLoadingStatus(false);
    }
  }, [spinActive]);

  useEffect(() => {
    if (!isOpen) return;
    void refreshStatus();
    const timer = setInterval(() => setMsUntilNext((current) => Math.max(0, current - 1000)), 1000);
    return () => clearInterval(timer);
  }, [isOpen, refreshStatus]);

  const handleClose = useCallback(() => {
    setView("wheel");
    setSpinSession(null);
    setSpinActive(false);
    setIsSpinning(false);
    onCloseRef.current();
    onStatusChangeRef.current?.();
  }, []);

  const handleSpinComplete = useCallback(() => {
    setIsSpinning(false);
    setSpinActive(false);
    setView("result");
    onStatusChangeRef.current?.();
  }, []);

  const handleStartSpin = useCallback(async () => {
    if (isSpinning || !allowedToSpin) return;
    setIsSpinning(true);
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      const response = await fetch("/api/poster-test/wheel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      });
      const data = (await response.json()) as {
        success?: boolean;
        outcome?: Outcome;
        msUntilNextSpin?: number;
        canSpin?: boolean;
        testMode?: boolean;
        error?: string;
      };
      if (!data.success || !data.outcome) {
        setIsSpinning(false);
        if (data.error === "COOLDOWN" && !testMode) {
          setAllowedToSpin(false);
          setMsUntilNext(data.msUntilNextSpin ?? 0);
        }
        return;
      }
      setOutcome(data.outcome);
      setAllowedToSpin(Boolean(testMode || data.canSpin));
      setMsUntilNext(testMode ? 0 : data.msUntilNextSpin ?? 0);
      sessionIdRef.current += 1;
      setSpinSession({
        id: sessionIdRef.current,
        segmentIndex: luckyWheelResolveSegmentIndex(data.outcome.segmentIndex, data.outcome.segmentId),
        segmentId: data.outcome.segmentId,
      });
      setSpinActive(true);
    } catch {
      setIsSpinning(false);
    }
  }, [allowedToSpin, isSpinning, testMode]);

  const handleSpinAgain = useCallback(() => {
    setView("wheel");
    setOutcome(null);
    setSpinSession(null);
    setSpinActive(false);
    setIsSpinning(false);
    setAllowedToSpin(true);
    setMsUntilNext(0);
    void refreshStatus();
  }, [refreshStatus]);

  const handleTestReset = useCallback(async () => {
    if (!testMode || resetting) return;
    setResetting(true);
    try {
      await onTestReset?.();
      setView("wheel");
      setOutcome(null);
      setAllowedToSpin(true);
      setMsUntilNext(0);
      await refreshStatus();
    } finally {
      setResetting(false);
    }
  }, [onTestReset, refreshStatus, resetting, testMode]);

  if (!isOpen) return null;

  const showActiveTicket = Boolean(
    !testMode && activeWin && activeWin.status === "active" && view !== "result" && !isSpinning,
  );
  const showRedeemedOrExpired = Boolean(
    !testMode && (latestWinStatus === "redeemed" || latestWinStatus === "expired") && !allowedToSpin,
  );
  const showSpinResult = view === "result" && Boolean(outcome);
  const showWheel = Boolean(user) && (showSpinResult || (!showActiveTicket && !showRedeemedOrExpired));

  return (
    <AnimatePresence>
      <motion.div
        key="wheel-popup"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[1200] flex flex-col bg-black"
      >
        <div
          className="relative z-[1210] flex shrink-0 items-center justify-between border-b border-white/5 bg-black px-4 py-3"
          style={{ paddingTop: "max(0.85rem, calc(env(safe-area-inset-top) + 6px))" }}
        >
          <button
            type="button"
            onClick={handleClose}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-500/40 text-amber-200"
            aria-label={t("back")}
          >
            ←
          </button>
          <MenuChooserLanguageFlags />
        </div>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-4">
          {!user ? (
            <p className="text-center text-sm text-white/70">{t("lucky_wheel_login_required")}</p>
          ) : showActiveTicket && activeWin ? (
            <PosterTestLuckyWheelResult
              isLoss={false}
              win={activeWin}
              msUntilNext={msUntilNext}
              onClose={handleClose}
            />
          ) : showRedeemedOrExpired ? (
            <PosterTestLuckyWheelResult
              isLoss={Boolean(lastResult?.isLoss) && !lastResult?.win}
              segmentId={lastResult?.segmentId}
              win={lastResult?.win ?? activeWin}
              msUntilNext={msUntilNext}
              onClose={handleClose}
            />
          ) : showWheel ? (
            <div className="flex w-full max-w-sm flex-col items-center">
              {!showSpinResult ? (
                <div className="mb-4 max-w-[min(92vw,24rem)] text-center">
                  <h2 className="text-lg font-semibold tracking-wide text-white">{t("wheel_popup_title")}</h2>
                  <p className="mt-1.5 text-xs text-white/55">
                    {testMode ? t("poster_test_wheel_test_notice") : t("wheel_popup_cooldown_rule")}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-white/45">
                    {testMode ? t("poster_test_wheel_test_mode") : t("lucky_wheel_limits_notice")}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-white/45">{t("lucky_wheel_prize_limits_notice")}</p>
                </div>
              ) : null}
              <PosterTestLuckyWheel
                spinSession={spinSession}
                spinActive={spinActive}
                onSpinComplete={handleSpinComplete}
                onSpinClick={() => void handleStartSpin()}
                allowedToSpin={!showSpinResult && allowedToSpin && !loadingStatus && (promotionOpen || testMode)}
                isSpinning={isSpinning}
              />
              {showSpinResult && outcome ? (
                <div className="mt-4 w-full">
                  <PosterTestLuckyWheelResult
                    isLoss={outcome.isLoss}
                    segmentId={outcome.segmentId}
                    win={outcome.win}
                    msUntilNext={msUntilNext}
                    onClose={handleClose}
                    testMode={testMode}
                    onSpinAgain={handleSpinAgain}
                  />
                </div>
              ) : (
                <>
                  {!promotionOpen && !testMode ? (
                    <p className="mt-4 text-center text-sm text-white/60">{t("lucky_wheel_inactive")}</p>
                  ) : null}
                  {!isSpinning && !allowedToSpin && msUntilNext > 0 ? (
                    <div className="mt-5 text-center">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">{t("wheel_popup_next_spin")}</p>
                      <p className="mt-1.5 font-mono text-2xl font-semibold text-amber-200">
                        {formatWheelCooldownRemaining(msUntilNext)}
                      </p>
                    </div>
                  ) : null}
                  {isSpinning ? <p className="mt-4 text-xs text-white/50">{t("wheel_popup_selecting")}</p> : null}
                  {testMode ? (
                    <div className="mt-4">
                      <PosterTestWheelTestResetButton onReset={handleTestReset} disabled={resetting || isSpinning} />
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
