"use client";

import { useCallback, useEffect, useState } from "react";
import type { LuckyWheelConfig } from "@/lib/poster-test-auth/luckyWheelConfig";
import {
  formatMerchantDateTime,
  luckyWheelOpLabel,
  luckyWheelPrizeLabel,
  luckyWheelStatusLabel,
  merchantT,
} from "@/lib/poster-test-auth/merchantCopy";

type ReceivedPrize = {
  id: string;
  publicId: string;
  prizeKind: string;
  status: string;
  wonAt: string;
  expiresAt: string;
  isTest: boolean;
  userName: string;
  userPhone: string;
  userEmail: string;
};

type DiscountSummary = {
  realTotal: number;
  realCocktail: number;
  realTincture: number;
  testTotal: number;
  testCocktail: number;
  testTincture: number;
  realRows: ReceivedPrize[];
  testRows: ReceivedPrize[];
};

type Dashboard = {
  success?: boolean;
  config?: LuckyWheelConfig;
  stats?: Record<string, unknown> | null;
  history?: Array<Record<string, unknown>>;
  wins?: Array<Record<string, unknown>>;
  receivedPrizes?: ReceivedPrize[];
  discountSummary?: DiscountSummary | null;
  prizeFrom?: string;
  prizeTo?: string;
  ops?: Array<Record<string, unknown>>;
  week?: { week_start?: string; cocktail_days?: number[] } | null;
};

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

function guestLabel(row: ReceivedPrize): string {
  const contact = row.userPhone || row.userEmail || merchantT("lucky_wheel_admin_no_contact");
  return row.userName ? `${row.userName} · ${contact}` : contact;
}

function sectorLabel(sectorId: string): string {
  const key = `lucky_wheel_sector_name_${sectorId}`;
  const label = merchantT(key);
  return label === key ? sectorId : label;
}

function formatStatValue(value: unknown): string {
  if (value === "unknown") return merchantT("lucky_wheel_unknown");
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, count]) => `${sectorLabel(key)}: ${String(count)}`)
      .join(", ");
  }
  return String(value);
}

function historyLabel(row: Record<string, unknown>): string {
  const next = row.new_config && typeof row.new_config === "object" ? (row.new_config as Record<string, unknown>) : null;
  if (next && Array.isArray(next.cocktailDays)) return merchantT("lucky_wheel_admin_history_week");
  return merchantT("lucky_wheel_admin_history_settings");
}

export function PosterTestLuckyWheelAdmin() {
  const t = merchantT;
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<Dashboard | null>(null);
  const [config, setConfig] = useState<LuckyWheelConfig | null>(null);
  const [days, setDays] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const response = await fetch(`/api/poster-test/wheel/admin?${params.toString()}`, { cache: "no-store" });
    const json = (await response.json()) as Dashboard;
    if (!response.ok || !json.success) {
      setError(t("lucky_wheel_admin_load_error"));
      return;
    }
    setError(null);
    setData(json);
    if (json.config) setConfig(json.config);
    setDays(json.week?.cocktail_days ?? []);
  }, [from, t, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!config) return;
    if (days.length !== 3) {
      setError(t("lucky_wheel_admin_need_three_days"));
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/poster-test/wheel/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          weekStart: data?.week?.week_start,
          cocktailDays: days,
        }),
      });
      const json = (await response.json()) as Dashboard;
      if (!response.ok || !json.success) {
        setError(t("lucky_wheel_admin_save_error"));
        return;
      }
      setData(json);
      if (json.config) setConfig(json.config);
    } finally {
      setSaving(false);
    }
  };

  if (!config) {
    return <p className="p-4 text-sm text-white/50">{error ?? t("poster_test_wheel_loading")}</p>;
  }

  const field = (key: keyof LuckyWheelConfig, label: string) => (
    <label className="block text-xs text-white/60">
      {label}
      <input
        className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
        value={String(config[key] ?? "")}
        onChange={(event) => {
          const raw = event.target.value;
          const numeric = typeof config[key] === "number";
          setConfig({ ...config, [key]: numeric ? Number(raw) : raw });
        }}
      />
    </label>
  );

  const stats = data?.stats ?? {};
  const prizes = data?.receivedPrizes ?? [];
  const discounts = data?.discountSummary;

  return (
    <div className="space-y-5 p-4 text-white">
      <h2 className="text-lg font-semibold">{t("lucky_wheel_admin_title")}</h2>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-white/60">
          {t("lucky_wheel_admin_from")}
          <input type="date" className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="text-xs text-white/60">
          {t("lucky_wheel_admin_to")}
          <input type="date" className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <button type="button" className="rounded-xl border border-white/15 px-3 py-2 text-sm" onClick={() => void load()}>
        {t("poster_test_merchant_refresh")}
      </button>

      <section className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3">
        <h3 className="text-sm font-semibold">{t("lucky_wheel_admin_prizes_title")}</h3>
        <p className="text-xs leading-relaxed text-white/60">{t("lucky_wheel_admin_prizes_hint")}</p>
        {data?.prizeFrom && data?.prizeTo ? (
          <p className="text-xs text-white/50">
            {t("lucky_wheel_admin_prizes_period")}: {data.prizeFrom} — {data.prizeTo}
          </p>
        ) : null}
        {prizes.length === 0 ? (
          <p className="text-sm text-white/50">{t("lucky_wheel_admin_prizes_empty")}</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {prizes.map((row) => (
              <li key={row.id} className="rounded-xl border border-white/10 p-3">
                <p className="font-semibold">{guestLabel(row)}</p>
                <p className="mt-1">{luckyWheelPrizeLabel(row.prizeKind)}</p>
                <p className="mt-1 text-xs text-white/60">
                  {formatMerchantDateTime(row.wonAt)} · {luckyWheelStatusLabel(row.status)} ·{" "}
                  {row.isTest ? t("lucky_wheel_admin_test_mark") : t("lucky_wheel_admin_real_mark")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3">
        <h3 className="text-sm font-semibold">{t("lucky_wheel_admin_discounts_title")}</h3>
        <p className="text-xs leading-relaxed text-white/60">{t("lucky_wheel_admin_discounts_hint")}</p>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="text-[10px] uppercase tracking-wide text-white/40">{t("lucky_wheel_admin_discounts_real_total")}</p>
            <p className="mt-1 font-semibold">{discounts?.realTotal ?? 0}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="text-[10px] uppercase tracking-wide text-white/40">{t("lucky_wheel_admin_discounts_test_total")}</p>
            <p className="mt-1 font-semibold">{discounts?.testTotal ?? 0}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="text-[10px] uppercase tracking-wide text-white/40">{t("lucky_wheel_admin_discounts_real_cocktail")}</p>
            <p className="mt-1 font-semibold">{discounts?.realCocktail ?? 0}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="text-[10px] uppercase tracking-wide text-white/40">{t("lucky_wheel_admin_discounts_test_cocktail")}</p>
            <p className="mt-1 font-semibold">{discounts?.testCocktail ?? 0}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="text-[10px] uppercase tracking-wide text-white/40">{t("lucky_wheel_admin_discounts_real_tincture")}</p>
            <p className="mt-1 font-semibold">{discounts?.realTincture ?? 0}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="text-[10px] uppercase tracking-wide text-white/40">{t("lucky_wheel_admin_discounts_test_tincture")}</p>
            <p className="mt-1 font-semibold">{discounts?.testTincture ?? 0}</p>
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs text-white/60">{t("lucky_wheel_admin_discounts_real_list")}</p>
          {(discounts?.realRows ?? []).length === 0 ? (
            <p className="text-sm text-white/50">{t("lucky_wheel_admin_discounts_empty")}</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {(discounts?.realRows ?? []).map((row) => (
                <li key={`real-${row.id}`} className="rounded-xl border border-white/10 p-3">
                  <p className="font-semibold">{guestLabel(row)}</p>
                  <p className="mt-1">
                    {luckyWheelPrizeLabel(row.prizeKind)} · {formatMerchantDateTime(row.wonAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="mb-2 text-xs text-white/60">{t("lucky_wheel_admin_discounts_test_list")}</p>
          {(discounts?.testRows ?? []).length === 0 ? (
            <p className="text-sm text-white/50">{t("lucky_wheel_admin_discounts_empty")}</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {(discounts?.testRows ?? []).map((row) => (
                <li key={`test-${row.id}`} className="rounded-xl border border-white/10 p-3">
                  <p className="font-semibold">{guestLabel(row)}</p>
                  <p className="mt-1">
                    {luckyWheelPrizeLabel(row.prizeKind)} · {formatMerchantDateTime(row.wonAt)} · {t("lucky_wheel_admin_test_mark")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2 text-sm">
        {Object.entries(stats).map(([key, value]) => (
          <div key={key} className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="text-[10px] uppercase tracking-wide text-white/40">
              {t(`lucky_wheel_stat_${key}`) === `lucky_wheel_stat_${key}` ? key : t(`lucky_wheel_stat_${key}`)}
            </p>
            <p className="mt-1 font-semibold">{formatStatValue(value)}</p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={config.promotionEnabled} onChange={(e) => setConfig({ ...config, promotionEnabled: e.target.checked })} />
          {t("lucky_wheel_admin_promo_active")}
        </label>
        {field("testPeriodStart", t("lucky_wheel_admin_test_start"))}
        {field("testPeriodEnd", t("lucky_wheel_admin_test_end"))}
        {field("dailyBudgetVnd", t("lucky_wheel_admin_daily_budget"))}
        {field("cocktailDayBudgetVnd", t("lucky_wheel_admin_cocktail_day_budget"))}
        {field("weeklyBudgetVnd", t("lucky_wheel_admin_weekly_budget"))}
        {field("tinctureDailyLimit", t("lucky_wheel_admin_tincture_limit"))}
        {field("tinctureCostVnd", t("lucky_wheel_admin_tincture_cost"))}
        {field("beerDailyLimit", t("lucky_wheel_admin_beer_limit"))}
        {field("beerIntervalDays", t("lucky_wheel_admin_beer_interval"))}
        {field("beerCostVnd", t("lucky_wheel_admin_beer_cost"))}
        {field("cocktailWeeklyLimit", t("lucky_wheel_admin_cocktail_week"))}
        {field("cocktailDailyLimit", t("lucky_wheel_admin_cocktail_daily"))}
        {field("cocktailCostVnd", t("lucky_wheel_admin_cocktail_cost"))}
        {field("businessStartHour", t("lucky_wheel_admin_business_start"))}
        {field("businessDurationHours", t("lucky_wheel_admin_business_hours"))}
        {field("weightMimo", t("lucky_wheel_admin_weight_mimo"))}
        {field("weightTincture", t("lucky_wheel_admin_weight_tincture"))}
        {field("weightBeer", t("lucky_wheel_admin_weight_beer"))}
        {field("weightNoBonus", t("lucky_wheel_admin_weight_no_bonus"))}
        {field("weightCocktail", t("lucky_wheel_admin_weight_cocktail"))}
        {field("weightDiscountCocktail", t("lucky_wheel_admin_weight_discount_cocktail"))}
        {field("weightDiscountTincture", t("lucky_wheel_admin_weight_discount_tincture"))}
        {field("weightJackpot", t("lucky_wheel_admin_weight_jackpot"))}
        {field("spinCooldownHours", t("lucky_wheel_admin_cooldown"))}
        {field("winExpiryHours", t("lucky_wheel_admin_expiry"))}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={config.spreadEnabled} onChange={(e) => setConfig({ ...config, spreadEnabled: e.target.checked })} />
          {t("lucky_wheel_admin_spread")}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={config.discountEnabled} onChange={(e) => setConfig({ ...config, discountEnabled: e.target.checked })} />
          {t("lucky_wheel_admin_discount_enabled")}
        </label>
        {field("discountCocktailDailyLimit", t("lucky_wheel_admin_discount_cocktail_limit"))}
        {field("discountTinctureDailyLimit", t("lucky_wheel_admin_discount_tincture_limit"))}
        {field("discountCocktailCostVnd", t("lucky_wheel_admin_discount_cocktail_cost"))}
        {field("discountTinctureCostVnd", t("lucky_wheel_admin_discount_tincture_cost"))}
        {field("discountFinancialLimitVnd", t("lucky_wheel_admin_discount_finance"))}
        <label className="block text-xs text-white/60">
          {t("lucky_wheel_admin_discount_cocktail_drinks")}
          <input
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
            value={config.discountCocktailDrinks.join(", ")}
            onChange={(event) =>
              setConfig({
                ...config,
                discountCocktailDrinks: event.target.value.split(",").map((item) => item.trim()).filter(Boolean),
              })
            }
          />
        </label>
        <label className="block text-xs text-white/60">
          {t("lucky_wheel_admin_discount_tincture_drinks")}
          <input
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
            value={config.discountTinctureDrinks.join(", ")}
            onChange={(event) =>
              setConfig({
                ...config,
                discountTinctureDrinks: event.target.value.split(",").map((item) => item.trim()).filter(Boolean),
              })
            }
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={config.jackpotEnabled} onChange={(e) => setConfig({ ...config, jackpotEnabled: e.target.checked })} />
          {t("lucky_wheel_admin_jackpot_enabled")}
        </label>
        {field("jackpotAmountVnd", t("lucky_wheel_admin_jackpot_amount"))}
        {field("jackpotDailyLimit", t("lucky_wheel_admin_jackpot_limit"))}
        {field("jackpotBudgetVnd", t("lucky_wheel_admin_jackpot_budget"))}
      </section>

      <section>
        <p className="mb-2 text-sm text-white/70">{t("lucky_wheel_admin_cocktail_days")}</p>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => (
            <button
              key={day}
              type="button"
              className={`rounded-full px-3 py-1 text-xs ${days.includes(day) ? "bg-amber-300 text-black" : "border border-white/15"}`}
              onClick={() => {
                setDays((current) =>
                  current.includes(day) ? current.filter((item) => item !== day) : current.length < 3 ? [...current, day].sort() : current,
                );
              }}
            >
              {t(`lucky_wheel_weekday_${day}`)}
            </button>
          ))}
        </div>
      </section>

      <button type="button" disabled={saving} onClick={() => void save()} className="w-full rounded-2xl bg-amber-300 py-3 text-sm font-semibold text-black">
        {t("lucky_wheel_admin_save")}
      </button>

      <section>
        <h3 className="mb-2 text-sm font-semibold">{t("lucky_wheel_admin_history")}</h3>
        <ul className="space-y-2 text-xs text-white/60">
          {(data?.history ?? []).map((row) => (
            <li key={String(row.id)} className="rounded-xl border border-white/10 p-2">
              {formatMerchantDateTime(String(row.changed_at ?? ""))} · {historyLabel(row)}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="mb-2 text-sm font-semibold">{t("lucky_wheel_admin_ops")}</h3>
        <ul className="space-y-2 text-xs text-white/60">
          {(data?.ops ?? []).map((row) => (
            <li key={String(row.id)} className="rounded-xl border border-white/10 p-2">
              {formatMerchantDateTime(String(row.created_at ?? ""))} · {luckyWheelOpLabel(String(row.op_type ?? ""))} · {String(row.amount_vnd)} ₫
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
