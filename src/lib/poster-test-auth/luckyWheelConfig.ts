import {
  LUCKY_WHEEL_DISCOUNT_COCKTAIL_DRINK_IDS,
  LUCKY_WHEEL_DISCOUNT_TINCTURE_DRINK_IDS,
} from "@/lib/poster-test-auth/luckyWheelPrizeDrinks";

/**
 * Poster-test Lucky Wheel defaults for the current owner economy.
 * Percentage discounts are on, cost nothing against the discount money cap,
 * and drop more often than free items. Daily discount counts stay capped.
 * Jackpot stays off and cannot be selected.
 * Default weights are starting values, not owner-approved final odds.
 */

export const LUCKY_WHEEL_SECTORS = [
  { index: 0, id: "mimo", prizeKind: null, labelKey: "lucky_wheel_sector_mimo" },
  { index: 1, id: "tincture", prizeKind: "tincture", labelKey: "lucky_wheel_sector_tincture" },
  { index: 2, id: "discount_cocktail", prizeKind: "discount_cocktail", labelKey: "lucky_wheel_sector_discount_cocktail" },
  { index: 3, id: "beer", prizeKind: "beer", labelKey: "lucky_wheel_sector_beer" },
  { index: 4, id: "no_bonus", prizeKind: null, labelKey: "lucky_wheel_sector_no_bonus" },
  { index: 5, id: "discount_tincture", prizeKind: "discount_tincture", labelKey: "lucky_wheel_sector_discount_tincture" },
  { index: 6, id: "cocktail", prizeKind: "cocktail", labelKey: "lucky_wheel_sector_cocktail" },
  { index: 7, id: "jackpot", prizeKind: "jackpot", labelKey: "lucky_wheel_sector_jackpot" },
] as const;

export type LuckyWheelSectorId = (typeof LUCKY_WHEEL_SECTORS)[number]["id"];
export type LuckyWheelPrizeKind =
  | "tincture"
  | "beer"
  | "cocktail"
  | "discount_cocktail"
  | "discount_tincture"
  | "jackpot";

export type LuckyWheelWinStatus = "active" | "redeemed" | "expired" | "cancelled";
export type LuckyWheelVisitReason = "specific" | "anyway" | "first" | "unspecified";
export type LuckyWheelVisitKind = "first" | "repeat" | "unknown";

export type LuckyWheelConfig = {
  promotionEnabled: boolean;
  testPeriodStart: string;
  testPeriodEnd: string;
  dailyBudgetVnd: number;
  cocktailDayBudgetVnd: number;
  weeklyBudgetVnd: number;
  tinctureDailyLimit: number;
  tinctureCostVnd: number;
  beerDailyLimit: number;
  beerIntervalDays: number;
  beerCostVnd: number;
  cocktailWeeklyLimit: number;
  cocktailDailyLimit: number;
  cocktailCostVnd: number;
  weightMimo: number;
  weightTincture: number;
  weightDiscountCocktail: number;
  weightBeer: number;
  weightNoBonus: number;
  weightDiscountTincture: number;
  weightCocktail: number;
  weightJackpot: number;
  discountEnabled: boolean;
  discountCocktailDailyLimit: number;
  discountTinctureDailyLimit: number;
  discountCocktailCostVnd: number;
  discountTinctureCostVnd: number;
  discountFinancialLimitVnd: number;
  discountCocktailDrinks: string[];
  discountTinctureDrinks: string[];
  jackpotEnabled: boolean;
  jackpotAmountVnd: number;
  jackpotDailyLimit: number;
  jackpotBudgetVnd: number;
  spreadEnabled: boolean;
  businessStartHour: number;
  businessDurationHours: number;
  spinCooldownHours: number;
  winExpiryHours: number;
};

export const LUCKY_WHEEL_DEFAULT_CONFIG: LuckyWheelConfig = {
  promotionEnabled: true,
  testPeriodStart: "",
  testPeriodEnd: "",
  dailyBudgetVnd: 35_000,
  cocktailDayBudgetVnd: 65_000,
  weeklyBudgetVnd: 335_000,
  tinctureDailyLimit: 2,
  tinctureCostVnd: 10_000,
  beerDailyLimit: 1,
  beerIntervalDays: 2,
  beerCostVnd: 15_000,
  cocktailWeeklyLimit: 3,
  cocktailDailyLimit: 1,
  cocktailCostVnd: 30_000,
  weightMimo: 37,
  weightTincture: 3,
  weightDiscountCocktail: 7,
  weightBeer: 2,
  weightNoBonus: 37,
  weightDiscountTincture: 12,
  weightCocktail: 1,
  weightJackpot: 0,
  discountEnabled: true,
  discountCocktailDailyLimit: 2,
  discountTinctureDailyLimit: 10,
  discountCocktailCostVnd: 0,
  discountTinctureCostVnd: 0,
  discountFinancialLimitVnd: 70_000,
  discountCocktailDrinks: [...LUCKY_WHEEL_DISCOUNT_COCKTAIL_DRINK_IDS],
  discountTinctureDrinks: [...LUCKY_WHEEL_DISCOUNT_TINCTURE_DRINK_IDS],
  jackpotEnabled: false,
  jackpotAmountVnd: 200_000,
  jackpotDailyLimit: 0,
  jackpotBudgetVnd: 0,
  spreadEnabled: true,
  businessStartHour: 17,
  businessDurationHours: 12,
  spinCooldownHours: 16,
  winExpiryHours: 2,
};

export const LUCKY_WHEEL_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** ICT clock as hour + minute/60, matching the SQL spin path. Seconds are ignored. */
export function luckyWheelIctHourFraction(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: LUCKY_WHEEL_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  const normalizedHour = hour === 24 ? 0 : hour;
  return normalizedHour + minute / 60;
}

export function luckyWheelBonusHoursElapsed(config: LuckyWheelConfig, now: Date = new Date()): number {
  let elapsed = luckyWheelIctHourFraction(now) - config.businessStartHour;
  if (elapsed < 0) elapsed += 24;
  return elapsed;
}

/**
 * Guest bonuses may drop from the start hour inclusive until start+duration exclusive.
 * With the default 17:00 start and 12-hour duration, 17:00 is inside and 05:00 is outside.
 */
export function isLuckyWheelBonusHoursOpen(config: LuckyWheelConfig, now: Date = new Date()): boolean {
  const duration = Math.max(1, config.businessDurationHours);
  return luckyWheelBonusHoursElapsed(config, now) < duration;
}

export function luckyWheelBonusWindowEndHour(config: LuckyWheelConfig): number {
  return (config.businessStartHour + Math.max(1, config.businessDurationHours)) % 24;
}

function asInt(value: unknown, fallback: number, min = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.floor(n));
}

function asBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}

function asDate(value: unknown): string {
  const raw = String(value ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item ?? "").trim())
    .filter(Boolean)
    .slice(0, 200);
}

export function normalizeLuckyWheelConfig(raw: unknown): LuckyWheelConfig {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const d = LUCKY_WHEEL_DEFAULT_CONFIG;
  return {
    promotionEnabled: asBool(src.promotionEnabled, d.promotionEnabled),
    testPeriodStart: asDate(src.testPeriodStart),
    testPeriodEnd: asDate(src.testPeriodEnd),
    dailyBudgetVnd: asInt(src.dailyBudgetVnd, d.dailyBudgetVnd),
    cocktailDayBudgetVnd: asInt(src.cocktailDayBudgetVnd, d.cocktailDayBudgetVnd),
    weeklyBudgetVnd: asInt(src.weeklyBudgetVnd, d.weeklyBudgetVnd),
    tinctureDailyLimit: asInt(src.tinctureDailyLimit, d.tinctureDailyLimit),
    tinctureCostVnd: asInt(src.tinctureCostVnd, d.tinctureCostVnd),
    beerDailyLimit: asInt(src.beerDailyLimit, d.beerDailyLimit),
    beerIntervalDays: Math.max(1, asInt(src.beerIntervalDays, d.beerIntervalDays, 1)),
    beerCostVnd: asInt(src.beerCostVnd, d.beerCostVnd),
    cocktailWeeklyLimit: asInt(src.cocktailWeeklyLimit, d.cocktailWeeklyLimit),
    cocktailDailyLimit: asInt(src.cocktailDailyLimit, d.cocktailDailyLimit),
    cocktailCostVnd: asInt(src.cocktailCostVnd, d.cocktailCostVnd),
    weightMimo: asInt(src.weightMimo, d.weightMimo),
    weightTincture: asInt(src.weightTincture, d.weightTincture),
    weightDiscountCocktail: asInt(src.weightDiscountCocktail, d.weightDiscountCocktail),
    weightBeer: asInt(src.weightBeer, d.weightBeer),
    weightNoBonus: asInt(src.weightNoBonus, d.weightNoBonus),
    weightDiscountTincture: asInt(src.weightDiscountTincture, d.weightDiscountTincture),
    weightCocktail: asInt(src.weightCocktail, d.weightCocktail),
    weightJackpot: asInt(src.weightJackpot, d.weightJackpot),
    discountEnabled: asBool(src.discountEnabled, d.discountEnabled),
    discountCocktailDailyLimit: asInt(src.discountCocktailDailyLimit, d.discountCocktailDailyLimit),
    discountTinctureDailyLimit: asInt(src.discountTinctureDailyLimit, d.discountTinctureDailyLimit),
    discountCocktailCostVnd: asInt(src.discountCocktailCostVnd, d.discountCocktailCostVnd),
    discountTinctureCostVnd: asInt(src.discountTinctureCostVnd, d.discountTinctureCostVnd),
    discountFinancialLimitVnd: asInt(src.discountFinancialLimitVnd, d.discountFinancialLimitVnd),
    discountCocktailDrinks:
      asStringList(src.discountCocktailDrinks).length > 0
        ? asStringList(src.discountCocktailDrinks)
        : [...d.discountCocktailDrinks],
    discountTinctureDrinks:
      asStringList(src.discountTinctureDrinks).length > 0
        ? asStringList(src.discountTinctureDrinks)
        : [...d.discountTinctureDrinks],
    jackpotEnabled: asBool(src.jackpotEnabled, d.jackpotEnabled),
    jackpotAmountVnd: asInt(src.jackpotAmountVnd, d.jackpotAmountVnd, 1),
    jackpotDailyLimit: asInt(src.jackpotDailyLimit, d.jackpotDailyLimit),
    jackpotBudgetVnd: asInt(src.jackpotBudgetVnd, d.jackpotBudgetVnd),
    spreadEnabled: asBool(src.spreadEnabled, d.spreadEnabled),
    businessStartHour: Math.min(23, asInt(src.businessStartHour, d.businessStartHour)),
    businessDurationHours: Math.min(24, Math.max(1, asInt(src.businessDurationHours, d.businessDurationHours, 1))),
    spinCooldownHours: Math.max(1, asInt(src.spinCooldownHours, d.spinCooldownHours, 1)),
    winExpiryHours: Math.max(1, asInt(src.winExpiryHours, d.winExpiryHours, 1)),
  };
}

export function luckyWheelDayBudget(config: LuckyWheelConfig, cocktailDay: boolean): number {
  return cocktailDay ? config.cocktailDayBudgetVnd : config.dailyBudgetVnd;
}

export function luckyWheelBonusTypeForPrize(kind: LuckyWheelPrizeKind): string {
  switch (kind) {
    case "tincture":
      return "wheel_tincture";
    case "beer":
      return "wheel_beer";
    case "cocktail":
      return "wheel_cocktail";
    case "discount_cocktail":
      return "wheel_d50_cocktail";
    case "discount_tincture":
      return "wheel_d50_tincture";
    case "jackpot":
      return "wheel_jackpot";
  }
}

export function luckyWheelNavCategoryForPrize(
  kind: LuckyWheelPrizeKind | null,
): "tincture" | "beer" | "cocktail" | "all" | null {
  if (kind === "tincture" || kind === "discount_tincture") return "tincture";
  if (kind === "beer") return "beer";
  if (kind === "cocktail" || kind === "discount_cocktail") return "cocktail";
  if (kind === "jackpot") return "all";
  return null;
}

export function isLuckyWheelTestPeriodOpen(config: LuckyWheelConfig, todayIso: string): boolean {
  if (!config.promotionEnabled) return false;
  if (config.testPeriodStart && todayIso < config.testPeriodStart) return false;
  if (config.testPeriodEnd && todayIso > config.testPeriodEnd) return false;
  return true;
}

/** Real beer prizes wait beerIntervalDays after the previous real beer win. Test wins do not start this clock. */
export function isLuckyWheelBeerIntervalOpen(
  lastRealBeerWonAtMs: number | null | undefined,
  nowMs: number,
  intervalDays: number,
): boolean {
  if (lastRealBeerWonAtMs == null || !Number.isFinite(lastRealBeerWonAtMs) || lastRealBeerWonAtMs <= 0) return true;
  const waitMs = Math.max(1, Math.floor(intervalDays)) * 24 * 60 * 60 * 1000;
  return nowMs >= lastRealBeerWonAtMs + waitMs;
}

/** A stored win is expired once its 2-hour clock has passed, even if the row is still marked active. */
export function effectiveLuckyWheelWinStatus(
  status: string | null | undefined,
  expiresAt: number | null | undefined,
  nowMs = Date.now(),
): LuckyWheelWinStatus | null {
  const raw = String(status ?? "").trim();
  if (!raw && (expiresAt == null || !Number.isFinite(Number(expiresAt)))) return null;
  if (raw === "redeemed" || raw === "cancelled") return raw;
  if (raw === "expired") return "expired";
  if (typeof expiresAt === "number" && Number.isFinite(expiresAt) && expiresAt <= nowMs) return "expired";
  return "active";
}

export function luckyWheelWinIsCurrentlyActive(
  win: { status?: string | null; expiresAt?: number | null; redeemed?: boolean } | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (!win || win.redeemed) return false;
  return effectiveLuckyWheelWinStatus(win.status, win.expiresAt, nowMs) === "active";
}
