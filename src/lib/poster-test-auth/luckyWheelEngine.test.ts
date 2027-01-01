import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LUCKY_WHEEL_DEFAULT_CONFIG, isLuckyWheelBeerIntervalOpen } from "./luckyWheelConfig";
import {
  applyLuckyWheelPick,
  canSpinLuckyWheel,
  emptyLuckyWheelDay,
  emptyLuckyWheelWeek,
  luckyWheelSectorWeights,
  msUntilNextLuckyWheelSpin,
  luckyWheelLandingRotation,
  luckyWheelResolveSegmentIndex,
  luckyWheelSegmentIndexAtPointer,
  luckyWheelTesterSectorWeights,
  pickWeeklyCocktailDays,
  simulateLuckyWheelPick,
} from "./luckyWheelEngine";

function runSpins(count: number, cocktailDay: boolean) {
  let day = emptyLuckyWheelDay();
  let week = emptyLuckyWheelWeek(cocktailDay);
  const config = { ...LUCKY_WHEEL_DEFAULT_CONFIG, spreadEnabled: false };
  for (let i = 0; i < count; i += 1) {
    const pick = simulateLuckyWheelPick(((i * 0.173) % 1), config, day, week, 1);
    if (pick.prizeKind === "tincture" || pick.prizeKind === "beer" || pick.prizeKind === "cocktail") {
      const next = applyLuckyWheelPick(day, week, pick);
      day = next.day;
      week = next.week;
    }
  }
  return { day, week };
}

describe("lucky wheel new economy", () => {
  it("makes percentage discounts winnable and more likely than free prizes", () => {
    const weights = luckyWheelSectorWeights(
      LUCKY_WHEEL_DEFAULT_CONFIG,
      emptyLuckyWheelDay(),
      emptyLuckyWheelWeek(true),
      1,
    );
    const discountWeight = weights[2] + weights[5];
    const freeWeight = weights[1] + weights[3] + weights[6];
    const previousDiscountWeight = 3 + 6;
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.discountEnabled, true);
    assert.equal(weights.reduce((sum, weight) => sum + weight, 0), 99);
    assert.equal(weights[0], 37);
    assert.equal(weights[4], 37);
    assert.equal(weights[2], 7);
    assert.equal(weights[5], 12);
    assert.equal(discountWeight, 19);
    assert.ok(discountWeight > previousDiscountWeight);
    assert.ok(discountWeight > freeWeight);
    assert.ok(weights[0] > discountWeight);
    assert.ok(weights[4] > discountWeight);
    assert.ok(weights[0] + weights[4] > discountWeight + freeWeight);
    assert.equal(weights[7], 0);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.jackpotEnabled, false);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.winExpiryHours, 2);
  });

  it("caps daily discounts at 10 infusion and 2 cocktail, counting discount cost as 0", () => {
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.discountTinctureDailyLimit, 10);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.discountCocktailDailyLimit, 2);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.beerDailyLimit, 1);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.beerIntervalDays, 2);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.discountTinctureCostVnd, 0);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.discountCocktailCostVnd, 0);

    const afterOldMoneyCap = luckyWheelSectorWeights(
      {
        ...LUCKY_WHEEL_DEFAULT_CONFIG,
        discountCocktailCostVnd: 70_000,
        discountTinctureCostVnd: 30_000,
        discountFinancialLimitVnd: 70_000,
      },
      { ...emptyLuckyWheelDay(), issuedDiscountTincture: 2, discountCostVnd: 70_000 },
      emptyLuckyWheelWeek(true),
      1,
    );
    assert.ok(afterOldMoneyCap[2] > 0);
    assert.ok(afterOldMoneyCap[5] > 0);

    const bothKindsOpen = luckyWheelSectorWeights(
      LUCKY_WHEEL_DEFAULT_CONFIG,
      { ...emptyLuckyWheelDay(), issuedDiscountCocktail: 1, issuedDiscountTincture: 9 },
      emptyLuckyWheelWeek(false),
      1,
    );
    assert.ok(bothKindsOpen[2] > 0);
    assert.ok(bothKindsOpen[5] > 0);

    const cocktailCapped = luckyWheelSectorWeights(
      LUCKY_WHEEL_DEFAULT_CONFIG,
      { ...emptyLuckyWheelDay(), issuedDiscountCocktail: 2, issuedDiscountTincture: 9 },
      emptyLuckyWheelWeek(false),
      1,
    );
    assert.equal(cocktailCapped[2], 0);
    assert.ok(cocktailCapped[5] > 0);

    const infusionCapped = luckyWheelSectorWeights(
      LUCKY_WHEEL_DEFAULT_CONFIG,
      { ...emptyLuckyWheelDay(), issuedDiscountCocktail: 1, issuedDiscountTincture: 10 },
      emptyLuckyWheelWeek(false),
      1,
    );
    assert.ok(infusionCapped[2] > 0);
    assert.equal(infusionCapped[5], 0);
  });

  it("blocks a second free beer until 2 days have passed", () => {
    const open = luckyWheelSectorWeights(
      LUCKY_WHEEL_DEFAULT_CONFIG,
      emptyLuckyWheelDay(),
      emptyLuckyWheelWeek(false),
      1,
      true,
    );
    assert.ok(open[3] > 0);

    const blocked = luckyWheelSectorWeights(
      LUCKY_WHEEL_DEFAULT_CONFIG,
      emptyLuckyWheelDay(),
      emptyLuckyWheelWeek(false),
      1,
      false,
    );
    assert.equal(blocked[3], 0);

    const lastBeer = Date.parse("2027-01-01T20:00:00+07:00");
    assert.equal(
      isLuckyWheelBeerIntervalOpen(lastBeer, Date.parse("2027-01-03T19:59:00+07:00"), 2),
      false,
    );
    assert.equal(
      isLuckyWheelBeerIntervalOpen(lastBeer, Date.parse("2027-01-03T20:00:00+07:00"), 2),
      true,
    );
    const tester = luckyWheelTesterSectorWeights(LUCKY_WHEEL_DEFAULT_CONFIG);
    assert.ok(tester[3] > 0);
  });

  it("never selects jackpot, including tester odds with jackpot flags forced on", () => {
    const forcedJackpot = {
      ...LUCKY_WHEEL_DEFAULT_CONFIG,
      jackpotEnabled: true,
      weightJackpot: 99,
      jackpotDailyLimit: 9,
      jackpotBudgetVnd: 9_000_000,
    };
    const guest = luckyWheelSectorWeights(forcedJackpot, emptyLuckyWheelDay(), emptyLuckyWheelWeek(true), 1);
    const tester = luckyWheelTesterSectorWeights(forcedJackpot);
    assert.equal(guest[7], 0);
    assert.equal(tester[7], 0);
    for (let i = 0; i < 1000; i += 1) {
      const pick = simulateLuckyWheelPick(i / 1000, forcedJackpot, emptyLuckyWheelDay(), emptyLuckyWheelWeek(true), 1);
      assert.notEqual(pick.prizeKind, "jackpot");
      assert.notEqual(pick.segmentIndex, 7);
    }
  });

  it("does not issue a cocktail on a non-cocktail day and keeps the sector", () => {
    const weights = luckyWheelSectorWeights(
      LUCKY_WHEEL_DEFAULT_CONFIG,
      emptyLuckyWheelDay(),
      emptyLuckyWheelWeek(false),
      1,
    );
    assert.equal(weights[6], 0);
    assert.equal(weights.length, 8);
  });

  for (const count of [10, 50, 100, 500, 1000]) {
    it(`keeps daily and weekly limits at ${count} spins`, () => {
      const normal = runSpins(count, false);
      assert.ok(normal.day.issuedTincture <= 2);
      assert.ok(normal.day.issuedBeer <= 1);
      assert.equal(normal.day.issuedCocktail, 0);
      assert.ok(normal.day.reservedFreeCostVnd <= 35_000);

      const cocktail = runSpins(count, true);
      assert.ok(cocktail.day.issuedTincture <= 2);
      assert.ok(cocktail.day.issuedBeer <= 1);
      assert.ok(cocktail.day.issuedCocktail <= 1);
      assert.ok(cocktail.day.reservedFreeCostVnd <= 65_000);
      assert.ok(cocktail.week.issuedCocktail <= 3);
      assert.ok(cocktail.week.reservedFreeCostVnd <= 335_000);
    });
  }

  it("still works when free prizes are exhausted", () => {
    const day = {
      ...emptyLuckyWheelDay(),
      issuedTincture: 2,
      issuedBeer: 1,
      issuedCocktail: 1,
      reservedFreeCostVnd: 65_000,
    };
    const week = { reservedFreeCostVnd: 65_000, issuedCocktail: 1, cocktailDay: true };
    const weights = luckyWheelSectorWeights(LUCKY_WHEEL_DEFAULT_CONFIG, day, week, 1);
    assert.equal(weights[1], 0);
    assert.equal(weights[3], 0);
    assert.equal(weights[6], 0);
    assert.ok(weights[2] > 0);
    assert.ok(weights[5] > 0);
    const miss = simulateLuckyWheelPick(0.1, LUCKY_WHEEL_DEFAULT_CONFIG, day, week, 1);
    assert.equal(miss.isLoss, true);
    const discount = simulateLuckyWheelPick(0.4, LUCKY_WHEEL_DEFAULT_CONFIG, day, week, 1);
    assert.ok(discount.prizeKind === "discount_cocktail" || discount.prizeKind === "discount_tincture");
  });

  it("counts cooldown from the last successful spin", () => {
    const last = Date.parse("2026-12-26T20:00:00+07:00");
    const nextMorning = Date.parse("2026-12-27T11:59:00+07:00");
    const unlocked = Date.parse("2026-12-27T12:00:00+07:00");
    assert.equal(canSpinLuckyWheel(last, nextMorning, 16), false);
    assert.equal(canSpinLuckyWheel(last, unlocked, 16), true);
    assert.ok(msUntilNextLuckyWheelSpin(last, nextMorning, 16) > 0);
  });

  it("picks three unique cocktail weekdays", () => {
    const days = pickWeeklyCocktailDays([0.1, 0.8, 0.4]);
    assert.equal(days.length, 3);
    assert.equal(new Set(days).size, 3);
  });

  it("keeps tester infusion, beer, and cocktail winnable after daily caps are gone", () => {
    const exhausted = luckyWheelSectorWeights(
      LUCKY_WHEEL_DEFAULT_CONFIG,
      {
        ...emptyLuckyWheelDay(),
        issuedTincture: 2,
        issuedBeer: 1,
        issuedCocktail: 1,
        reservedFreeCostVnd: 65_000,
      },
      { reservedFreeCostVnd: 335_000, issuedCocktail: 3, cocktailDay: true },
      1,
    );
    assert.equal(exhausted[1], 0);
    assert.equal(exhausted[3], 0);
    assert.equal(exhausted[6], 0);

    const tester = luckyWheelTesterSectorWeights(LUCKY_WHEEL_DEFAULT_CONFIG);
    assert.ok(tester[1] > 0);
    assert.ok(tester[3] > 0);
    assert.ok(tester[6] > 0);
    assert.ok(tester[2] > 0);
    assert.ok(tester[5] > 0);
    assert.equal(tester[7], 0);
  });

  it("does not give every free prize at the start of the day", () => {
    const early = luckyWheelSectorWeights(
      LUCKY_WHEEL_DEFAULT_CONFIG,
      { ...emptyLuckyWheelDay(), issuedTincture: 1, reservedFreeCostVnd: 10_000 },
      emptyLuckyWheelWeek(false),
      0,
    );
    assert.equal(early[1], 0);
  });

  it("lands each later spin on the API sector under the top pointer", () => {
    let rotation = 0;
    const sequence = [0, 4, 4, 0, 4, 0, 1, 4];
    for (const segmentIndex of sequence) {
      rotation = luckyWheelLandingRotation(rotation, segmentIndex);
      assert.equal(luckyWheelSegmentIndexAtPointer(rotation), segmentIndex);
    }
    rotation = luckyWheelLandingRotation(rotation, 1);
    assert.equal(luckyWheelSegmentIndexAtPointer(rotation), 1);
    assert.equal(luckyWheelResolveSegmentIndex(0, "tincture"), 1);
    assert.equal(luckyWheelResolveSegmentIndex(1, "mimo"), 0);
  });
});
