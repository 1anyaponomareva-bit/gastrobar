"use client";

import { useCallback, useEffect, useState } from "react";
import type { LuckyWheelConfig } from "@/lib/poster-test-auth/luckyWheelConfig";
import { useTranslation } from "@/lib/useTranslation";

type Dashboard = {
  success?: boolean;
  config?: LuckyWheelConfig;
  stats?: Record<string, unknown> | null;
  history?: Array<Record<string, unknown>>;
  wins?: Array<Record<string, unknown>>;
  ops?: Array<Record<string, unknown>>;
  week?: { week_start?: string; cocktail_days?: number[] } | null;
};

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

export function PosterTestLuckyWheelAdmin() {
  const { t } = useTranslation();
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

      <section className="grid grid-cols-2 gap-2 text-sm">
        {Object.entries(stats).map(([key, value]) => (
          <div key={key} className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="text-[10px] uppercase tracking-wide text-white/40">{t(`lucky_wheel_stat_${key}`) === `lucky_wheel_stat_${key}` ? key : t(`lucky_wheel_stat_${key}`)}</p>
            <p className="mt-1 font-semibold">{value === "unknown" ? t("lucky_wheel_unknown") : typeof value === "object" ? JSON.stringify(value) : String(value)}</p>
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
        {field("beerCostVnd", t("lucky_wheel_admin_beer_cost"))}
        {field("cocktailWeeklyLimit", t("lucky_wheel_admin_cocktail_week"))}
        {field("cocktailDailyLimit", t("lucky_wheel_admin_cocktail_daily"))}
        {field("cocktailCostVnd", t("lucky_wheel_admin_cocktail_cost"))}
        {field("businessStartHour", t("lucky_wheel_admin_business_start"))}
        {field("businessDurationHours", t("lucky_wheel_admin_business_hours"))}
        {field("weightMimo", "weight MIMO")}
        {field("weightTincture", "weight tincture")}
        {field("weightBeer", "weight beer")}
        {field("weightNoBonus", "weight no bonus")}
        {field("weightCocktail", "weight cocktail")}
        {field("weightDiscountCocktail", "weight discount cocktail")}
        {field("weightDiscountTincture", "weight discount tincture")}
        {field("weightJackpot", "weight jackpot")}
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
              {String(row.changed_at)} 
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="mb-2 text-sm font-semibold">{t("lucky_wheel_admin_ops")}</h3>
        <ul className="space-y-2 text-xs text-white/60">
          {(data?.ops ?? []).map((row) => (
            <li key={String(row.id)} className="rounded-xl border border-white/10 p-2">
              {String(row.created_at)} · {String(row.op_type)} · {String(row.amount_vnd)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
