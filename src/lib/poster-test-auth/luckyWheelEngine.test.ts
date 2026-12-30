import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LUCKY_WHEEL_DEFAULT_CONFIG } from "./luckyWheelConfig";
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
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.discountEnabled, true);
    assert.ok(weights[2] > 0);
    assert.ok(weights[5] > 0);
    assert.ok(discountWeight > freeWeight);
    assert.ok(weights[0] + weights[4] > discountWeight + freeWeight);
    assert.equal(weights[7], 0);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.jackpotEnabled, false);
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
    const pick = simulateLuckyWheelPick(0.4, LUCKY_WHEEL_DEFAULT_CONFIG, day, week, 1);
    assert.equal(pick.isLoss, true);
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
