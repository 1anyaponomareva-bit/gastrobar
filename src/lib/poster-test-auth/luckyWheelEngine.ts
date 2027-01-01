import {
  LUCKY_WHEEL_DEFAULT_CONFIG,
  LUCKY_WHEEL_SECTORS,
  isLuckyWheelBonusHoursOpen,
  luckyWheelDayBudget,
  type LuckyWheelConfig,
  type LuckyWheelPrizeKind,
} from "@/lib/poster-test-auth/luckyWheelConfig";

export type LuckyWheelDayState = {
  reservedFreeCostVnd: number;
  issuedTincture: number;
  issuedBeer: number;
  issuedCocktail: number;
  issuedDiscountCocktail: number;
  issuedDiscountTincture: number;
  discountCostVnd: number;
  jackpotIssued: number;
  jackpotCostVnd: number;
};

export type LuckyWheelWeekState = {
  reservedFreeCostVnd: number;
  issuedCocktail: number;
  cocktailDay: boolean;
};

export type LuckyWheelPick = {
  segmentIndex: number;
  segmentId: string;
  prizeKind: LuckyWheelPrizeKind | null;
  isLoss: boolean;
  costVnd: number;
};

export function emptyLuckyWheelDay(): LuckyWheelDayState {
  return {
    reservedFreeCostVnd: 0,
    issuedTincture: 0,
    issuedBeer: 0,
    issuedCocktail: 0,
    issuedDiscountCocktail: 0,
    issuedDiscountTincture: 0,
    discountCostVnd: 0,
    jackpotIssued: 0,
    jackpotCostVnd: 0,
  };
}

export function emptyLuckyWheelWeek(cocktailDay = false): LuckyWheelWeekState {
  return { reservedFreeCostVnd: 0, issuedCocktail: 0, cocktailDay };
}

export function pacedLuckyWheelLimit(
  dailyLimit: number,
  elapsedFraction: number,
  spreadEnabled: boolean,
): number {
  if (dailyLimit <= 0) return 0;
  if (!spreadEnabled) return dailyLimit;
  const elapsed = Math.min(1, Math.max(0, elapsedFraction));
  return Math.min(dailyLimit, Math.floor(dailyLimit * elapsed) + 1);
}

export function luckyWheelSectorWeights(
  config: LuckyWheelConfig,
  day: LuckyWheelDayState,
  week: LuckyWheelWeekState,
  elapsedFraction: number,
  beerIntervalOpen = true,
): number[] {
  const dayBudget = luckyWheelDayBudget(config, week.cocktailDay);
  const weights = [0, 0, 0, 0, 0, 0, 0, 0];

  weights[0] = Math.max(0, config.weightMimo);

  if (
    day.issuedTincture < pacedLuckyWheelLimit(config.tinctureDailyLimit, elapsedFraction, config.spreadEnabled) &&
    day.issuedTincture < config.tinctureDailyLimit &&
    day.reservedFreeCostVnd + config.tinctureCostVnd <= dayBudget &&
    week.reservedFreeCostVnd + config.tinctureCostVnd <= config.weeklyBudgetVnd
  ) {
    weights[1] = Math.max(0, config.weightTincture);
  }

  if (
    config.discountEnabled &&
    config.weightDiscountCocktail > 0 &&
    day.issuedDiscountCocktail < config.discountCocktailDailyLimit &&
    luckyWheelDiscountFitsFinancialLimit(day, config)
  ) {
    weights[2] = config.weightDiscountCocktail;
  }

  if (
    beerIntervalOpen &&
    day.issuedBeer < pacedLuckyWheelLimit(config.beerDailyLimit, elapsedFraction, config.spreadEnabled) &&
    day.issuedBeer < config.beerDailyLimit &&
    day.reservedFreeCostVnd + config.beerCostVnd <= dayBudget &&
    week.reservedFreeCostVnd + config.beerCostVnd <= config.weeklyBudgetVnd
  ) {
    weights[3] = Math.max(0, config.weightBeer);
  }

  weights[4] = Math.max(0, config.weightNoBonus);

  if (
    config.discountEnabled &&
    config.weightDiscountTincture > 0 &&
    day.issuedDiscountTincture < config.discountTinctureDailyLimit &&
    luckyWheelDiscountFitsFinancialLimit(day, config)
  ) {
    weights[5] = config.weightDiscountTincture;
  }

  if (
    week.cocktailDay &&
    day.issuedCocktail < pacedLuckyWheelLimit(config.cocktailDailyLimit, elapsedFraction, config.spreadEnabled) &&
    day.issuedCocktail < config.cocktailDailyLimit &&
    week.issuedCocktail < config.cocktailWeeklyLimit &&
    day.reservedFreeCostVnd + config.cocktailCostVnd <= dayBudget &&
    week.reservedFreeCostVnd + config.cocktailCostVnd <= config.weeklyBudgetVnd
  ) {
    weights[6] = Math.max(0, config.weightCocktail);
  }

  // Jackpot stays visible on the wheel, but the prize must never drop.
  weights[7] = 0;

  if (weights.every((weight) => weight <= 0)) {
    weights[0] = 1;
    weights[4] = 1;
  }

  return weights;
}

/** Outside the bonus window every prize weight is zero, so a guest spin can only land on a miss. */
export function luckyWheelGuestSectorWeights(
  config: LuckyWheelConfig,
  day: LuckyWheelDayState,
  week: LuckyWheelWeekState,
  elapsedFraction: number,
  now: Date = new Date(),
  beerIntervalOpen = true,
): number[] {
  if (!isLuckyWheelBonusHoursOpen(config, now)) {
    const weights = [0, 0, 0, 0, 0, 0, 0, 0];
    weights[0] = Math.max(0, config.weightMimo);
    weights[4] = Math.max(0, config.weightNoBonus);
    if (weights[0] <= 0 && weights[4] <= 0) {
      weights[0] = 1;
      weights[4] = 1;
    }
    return weights;
  }
  return luckyWheelSectorWeights(config, day, week, elapsedFraction, beerIntervalOpen);
}

/** Tester odds ignore remaining caps, pacing, prize budgets, and bonus hours. Jackpot still cannot drop. */
export function luckyWheelTesterSectorWeights(config: LuckyWheelConfig): number[] {
  return luckyWheelSectorWeights(
    { ...config, spreadEnabled: false, jackpotEnabled: false, weightJackpot: 0 },
    emptyLuckyWheelDay(),
    emptyLuckyWheelWeek(true),
    1,
  );
}

export function pickLuckyWheelSector(weights: number[], random01: number): number {
  const total = weights.reduce((sum, weight) => sum + Math.max(0, weight), 0);
  if (total <= 0) return 0;
  const clamped = Math.min(0.999999999, Math.max(0, random01));
  let cursor = clamped * total;
  for (let i = 0; i < weights.length; i += 1) {
    cursor -= Math.max(0, weights[i] ?? 0);
    if (cursor < 0) return i;
  }
  for (let i = weights.length - 1; i >= 0; i -= 1) {
    if ((weights[i] ?? 0) > 0) return i;
  }
  return 0;
}

/** Owner-confirmed: a −50% discount costs nothing against the money cap. Daily count caps still apply. */
export const LUCKY_WHEEL_DISCOUNT_FINANCIAL_COST_VND = 0;

export function luckyWheelDiscountFitsFinancialLimit(
  _day: LuckyWheelDayState,
  config: LuckyWheelConfig,
): boolean {
  // Cost is 0, so leftover money from earlier discount pricing cannot block the daily count caps.
  return LUCKY_WHEEL_DISCOUNT_FINANCIAL_COST_VND <= config.discountFinancialLimitVnd;
}

export function costForLuckyWheelPrize(kind: LuckyWheelPrizeKind, config: LuckyWheelConfig): number {
  switch (kind) {
    case "tincture":
      return config.tinctureCostVnd;
    case "beer":
      return config.beerCostVnd;
    case "cocktail":
      return config.cocktailCostVnd;
    case "discount_cocktail":
    case "discount_tincture":
      return LUCKY_WHEEL_DISCOUNT_FINANCIAL_COST_VND;
    case "jackpot":
      return config.jackpotAmountVnd;
  }
}

export function applyLuckyWheelPick(
  day: LuckyWheelDayState,
  week: LuckyWheelWeekState,
  pick: LuckyWheelPick,
): { day: LuckyWheelDayState; week: LuckyWheelWeekState } {
  const nextDay = { ...day };
  const nextWeek = { ...week };
  if (!pick.prizeKind) return { day: nextDay, week: nextWeek };
  if (pick.prizeKind === "tincture" || pick.prizeKind === "beer" || pick.prizeKind === "cocktail") {
    nextDay.reservedFreeCostVnd += pick.costVnd;
    nextWeek.reservedFreeCostVnd += pick.costVnd;
  }
  if (pick.prizeKind === "tincture") nextDay.issuedTincture += 1;
  if (pick.prizeKind === "beer") nextDay.issuedBeer += 1;
  if (pick.prizeKind === "cocktail") {
    nextDay.issuedCocktail += 1;
    nextWeek.issuedCocktail += 1;
  }
  if (pick.prizeKind === "discount_cocktail") {
    nextDay.issuedDiscountCocktail += 1;
    nextDay.discountCostVnd += LUCKY_WHEEL_DISCOUNT_FINANCIAL_COST_VND;
  }
  if (pick.prizeKind === "discount_tincture") {
    nextDay.issuedDiscountTincture += 1;
    nextDay.discountCostVnd += LUCKY_WHEEL_DISCOUNT_FINANCIAL_COST_VND;
  }
  if (pick.prizeKind === "jackpot") {
    nextDay.jackpotIssued += 1;
    nextDay.jackpotCostVnd += pick.costVnd;
  }
  return { day: nextDay, week: nextWeek };
}

export function simulateLuckyWheelPick(
  random01: number,
  config: LuckyWheelConfig = LUCKY_WHEEL_DEFAULT_CONFIG,
  day: LuckyWheelDayState = emptyLuckyWheelDay(),
  week: LuckyWheelWeekState = emptyLuckyWheelWeek(false),
  elapsedFraction = 1,
  now?: Date,
  beerIntervalOpen = true,
): LuckyWheelPick {
  const weights =
    now === undefined
      ? luckyWheelSectorWeights(config, day, week, elapsedFraction, beerIntervalOpen)
      : luckyWheelGuestSectorWeights(config, day, week, elapsedFraction, now, beerIntervalOpen);
  const segmentIndex = pickLuckyWheelSector(weights, random01);
  const sector = LUCKY_WHEEL_SECTORS[segmentIndex] ?? LUCKY_WHEEL_SECTORS[0];
  const prizeKind = sector.prizeKind;
  return {
    segmentIndex,
    segmentId: sector.id,
    prizeKind,
    isLoss: prizeKind === null,
    costVnd: prizeKind ? costForLuckyWheelPrize(prizeKind, config) : 0,
  };
}

export function canSpinLuckyWheel(lastSpinAt: number, now: number, cooldownHours: number): boolean {
  if (lastSpinAt <= 0) return true;
  return now >= lastSpinAt + cooldownHours * 60 * 60 * 1000;
}

export function msUntilNextLuckyWheelSpin(lastSpinAt: number, now: number, cooldownHours: number): number {
  if (lastSpinAt <= 0) return 0;
  return Math.max(0, lastSpinAt + cooldownHours * 60 * 60 * 1000 - now);
}

export const LUCKY_WHEEL_SECTOR_DEG = 45;
export const LUCKY_WHEEL_FULL_TURNS = 5;

export function luckyWheelNormalizeSegmentIndex(segmentIndex: number): number {
  const count = LUCKY_WHEEL_SECTORS.length;
  if (!Number.isFinite(segmentIndex)) return 0;
  return ((Math.round(segmentIndex) % count) + count) % count;
}

export function luckyWheelSegmentIndexForId(segmentId: string | null | undefined): number | null {
  const sector = LUCKY_WHEEL_SECTORS.find((item) => item.id === segmentId);
  return sector ? sector.index : null;
}

export function luckyWheelResolveSegmentIndex(
  segmentIndex: number | null | undefined,
  segmentId?: string | null,
): number {
  const fromId = luckyWheelSegmentIndexForId(segmentId);
  if (fromId !== null) return fromId;
  return luckyWheelNormalizeSegmentIndex(Number(segmentIndex ?? 0));
}

export function luckyWheelTargetMod(segmentIndex: number): number {
  const index = luckyWheelNormalizeSegmentIndex(segmentIndex);
  return ((-index * LUCKY_WHEEL_SECTOR_DEG) % 360 + 360) % 360;
}

export function luckyWheelLandingRotation(
  currentRotationDeg: number,
  segmentIndex: number,
  fullTurns = LUCKY_WHEEL_FULL_TURNS,
): number {
  const targetMod = luckyWheelTargetMod(segmentIndex);
  const prevMod = ((currentRotationDeg % 360) + 360) % 360;
  let delta = (targetMod - prevMod + 360) % 360;
  if (delta === 0) delta = 360;
  return currentRotationDeg + fullTurns * 360 + delta;
}

export function luckyWheelSegmentIndexAtPointer(rotationDeg: number): number {
  const count = LUCKY_WHEEL_SECTORS.length;
  const mod = ((rotationDeg % 360) + 360) % 360;
  return Math.round(((360 - mod) % 360) / LUCKY_WHEEL_SECTOR_DEG) % count;
}

export function pickWeeklyCocktailDays(randomValues: number[]): number[] {
  const days = [1, 2, 3, 4, 5, 6, 7];
  const chosen: number[] = [];
  const pool = [...days];
  for (let i = 0; i < 3 && pool.length > 0; i += 1) {
    const idx = Math.min(pool.length - 1, Math.floor(Math.max(0, randomValues[i] ?? 0) * pool.length));
    chosen.push(pool.splice(idx, 1)[0]!);
  }
  return chosen.sort((a, b) => a - b);
}
