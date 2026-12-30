"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/lib/useTranslation";
import { PosterTestLuckyWheelPrizeNote } from "@/components/poster-test/PosterTestLuckyWheelPrizeNote";
import { luckyWheelPrizeTitleKey } from "@/lib/poster-test-auth/luckyWheelPrizeDrinks";

type WinInfo = {
  publicId: string;
  prizeKind: string;
  status: string;
  wonAt: string;
  expiresAt: string;
};

export function PosterTestLuckyWheelStaff({ initialId, initialToken }: { initialId?: string; initialToken?: string }) {
  const { t } = useTranslation();
  const [publicId, setPublicId] = useState(initialId ?? "");
  const [token, setToken] = useState(initialToken ?? "");
  const [win, setWin] = useState<WinInfo | null>(null);
  const [paidOrderVnd, setPaidOrderVnd] = useState(0);
  const [orderNumber, setOrderNumber] = useState("");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [visitKind, setVisitKind] = useState("unknown");
  const [visitReason, setVisitReason] = useState("unspecified");
  const [visitAt, setVisitAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [message, setMessage] = useState<string | null>(null);

  const lookup = useCallback(async () => {
    if (!publicId) return;
    const params = new URLSearchParams({ id: publicId });
    if (token) params.set("token", token);
    const response = await fetch(`/api/poster-test/wheel/staff?${params.toString()}`, { cache: "no-store" });
    const data = (await response.json()) as {
      success?: boolean;
      win?: WinInfo;
      suggestion?: { orderId?: string | null; orderNumber?: string | null; visitKind?: string };
    };
    if (!data.success || !data.win) {
      setWin(null);
      setMessage(t("lucky_wheel_staff_not_found"));
      return;
    }
    setWin(data.win);
    setOrderId(data.suggestion?.orderId ?? null);
    setOrderNumber(data.suggestion?.orderNumber ?? "");
    setVisitKind(data.suggestion?.visitKind ?? "unknown");
    setMessage(null);
  }, [publicId, t, token]);

  useEffect(() => {
    if (initialId) void lookup();
  }, [initialId, lookup]);

  const redeem = async () => {
    const response = await fetch("/api/poster-test/wheel/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        publicId,
        token,
        paidOrderVnd,
        orderId,
        orderNumber,
        visitKind,
        visitReason,
        visitAt: visitAt ? new Date(visitAt).toISOString() : new Date().toISOString(),
      }),
    });
    const data = (await response.json()) as { success?: boolean; error?: string };
    setMessage(data.success ? t("lucky_wheel_staff_redeemed") : data.error ?? t("lucky_wheel_staff_redeem_error"));
    if (data.success) await lookup();
  };

  return (
    <div className="space-y-3 p-4 text-white">
      <h2 className="text-lg font-semibold">{t("lucky_wheel_staff_title")}</h2>
      <input className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm" placeholder={t("lucky_wheel_win_id")} value={publicId} onChange={(e) => setPublicId(e.target.value)} />
      <input className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm" placeholder={t("lucky_wheel_staff_token")} value={token} onChange={(e) => setToken(e.target.value)} />
      <button type="button" className="rounded-xl border border-white/15 px-3 py-2 text-sm" onClick={() => void lookup()}>
        {t("lucky_wheel_staff_check")}
      </button>
      {win ? (
        <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
          <p>
            {win.publicId} ·{" "}
            {luckyWheelPrizeTitleKey(win.prizeKind)
              ? t(luckyWheelPrizeTitleKey(win.prizeKind)!).replace(/\n/g, " ")
              : win.prizeKind}{" "}
            · {win.status}
          </p>
          <PosterTestLuckyWheelPrizeNote prizeKind={win.prizeKind} />
          <p>{win.wonAt} → {win.expiresAt}</p>
          <label className="block text-xs text-white/60">
            {t("lucky_wheel_staff_visit_at")}
            <input type="datetime-local" className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={visitAt} onChange={(e) => setVisitAt(e.target.value)} />
          </label>
          <label className="block text-xs text-white/60">
            {t("lucky_wheel_staff_paid")}
            <input type="number" min={0} className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={paidOrderVnd} onChange={(e) => setPaidOrderVnd(Number(e.target.value) || 0)} />
          </label>
          <label className="block text-xs text-white/60">
            {t("lucky_wheel_staff_order")}
            <input className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} />
          </label>
          <label className="block text-xs text-white/60">
            {t("lucky_wheel_staff_visit_kind")}
            <select className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={visitKind} onChange={(e) => setVisitKind(e.target.value)}>
              <option value="unknown">{t("lucky_wheel_visit_unknown")}</option>
              <option value="first">{t("lucky_wheel_visit_first")}</option>
              <option value="repeat">{t("lucky_wheel_visit_repeat")}</option>
            </select>
          </label>
          <p className="text-xs text-white/70">{t("lucky_wheel_visit_question")}</p>
          {[
            ["specific", "lucky_wheel_visit_specific"],
            ["anyway", "lucky_wheel_visit_anyway"],
            ["first", "lucky_wheel_visit_reason_first"],
            ["unspecified", "lucky_wheel_visit_unspecified"],
          ].map(([value, key]) => (
            <label key={value} className="flex items-center gap-2 text-xs">
              <input type="radio" checked={visitReason === value} onChange={() => setVisitReason(value)} />
              {t(key)}
            </label>
          ))}
          <button type="button" disabled={win.status !== "active"} onClick={() => void redeem()} className="w-full rounded-2xl bg-amber-300 py-3 text-sm font-semibold text-black">
            {t("lucky_wheel_staff_confirm")}
          </button>
        </div>
      ) : null}
      {message ? <p className="text-sm text-amber-200">{message}</p> : null}
    </div>
  );
}
