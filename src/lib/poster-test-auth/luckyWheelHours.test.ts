import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LUCKY_WHEEL_DEFAULT_CONFIG,
  isLuckyWheelBonusHoursOpen,
  luckyWheelBonusWindowEndHour,
} from "./luckyWheelConfig";
import {
  emptyLuckyWheelDay,
  emptyLuckyWheelWeek,
  luckyWheelGuestSectorWeights,
  luckyWheelTesterSectorWeights,
  simulateLuckyWheelPick,
} from "./luckyWheelEngine";

const hoursConfig = {
  ...LUCKY_WHEEL_DEFAULT_CONFIG,
  businessStartHour: 17,
  businessDurationHours: 12,
  jackpotEnabled: true,
  weightJackpot: 99,
};

function ict(isoLocal: string): Date {
  return new Date(`${isoLocal}+07:00`);
}

describe("lucky wheel 17:00-05:00 bonus window", () => {
  it("defaults to 17:00 inclusive through 05:00 exclusive in Asia/Ho_Chi_Minh", () => {
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.businessStartHour, 17);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.businessDurationHours, 12);
    assert.equal(luckyWheelBonusWindowEndHour(LUCKY_WHEEL_DEFAULT_CONFIG), 5);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.discountCocktailDailyLimit, 2);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.discountTinctureDailyLimit, 10);
    assert.equal(LUCKY_WHEEL_DEFAULT_CONFIG.beerIntervalDays, 2);
  });

  it("treats just before 17:00 as closed and 17:00 as open", () => {
    assert.equal(isLuckyWheelBonusHoursOpen(hoursConfig, ict("2027-01-01T16:59:00")), false);
    assert.equal(isLuckyWheelBonusHoursOpen(hoursConfig, ict("2027-01-01T17:00:00")), true);
  });

  it("treats just before 05:00 as open and 05:00 as closed", () => {
    assert.equal(isLuckyWheelBonusHoursOpen(hoursConfig, ict("2027-01-02T04:59:00")), true);
    assert.equal(isLuckyWheelBonusHoursOpen(hoursConfig, ict("2027-01-02T05:00:00")), false);
  });

  it("keeps overnight hours inside the window and daytime hours outside", () => {
    assert.equal(isLuckyWheelBonusHoursOpen(hoursConfig, ict("2027-01-01T22:15:00")), true);
    assert.equal(isLuckyWheelBonusHoursOpen(hoursConfig, ict("2027-01-02T00:30:00")), true);
    assert.equal(isLuckyWheelBonusHoursOpen(hoursConfig, ict("2027-01-02T12:00:00")), false);
    assert.equal(isLuckyWheelBonusHoursOpen(hoursConfig, ict("2027-01-02T16:00:00")), false);
  });

  it("forces a guest miss outside the window, including free drinks, discounts, and jackpot", () => {
    const closed = ict("2027-01-01T16:59:00");
    const weights = luckyWheelGuestSectorWeights(
      hoursConfig,
      emptyLuckyWheelDay(),
      emptyLuckyWheelWeek(true),
      1,
      closed,
    );
    assert.ok(weights[0] > 0);
    assert.ok(weights[4] > 0);
    assert.equal(weights[1], 0);
    assert.equal(weights[2], 0);
    assert.equal(weights[3], 0);
    assert.equal(weights[5], 0);
    assert.equal(weights[6], 0);
    assert.equal(weights[7], 0);

    for (let i = 0; i < 1000; i += 1) {
      const pick = simulateLuckyWheelPick(
        i / 1000,
        hoursConfig,
        emptyLuckyWheelDay(),
        emptyLuckyWheelWeek(true),
        1,
        closed,
      );
      assert.equal(pick.isLoss, true);
      assert.equal(pick.prizeKind, null);
      assert.ok(pick.segmentIndex === 0 || pick.segmentIndex === 4);
    }
  });

  it("still allows existing guest odds at 17:00 and just before 05:00", () => {
    for (const openAt of [ict("2027-01-01T17:00:00"), ict("2027-01-02T04:59:00")]) {
      const weights = luckyWheelGuestSectorWeights(
        { ...LUCKY_WHEEL_DEFAULT_CONFIG, spreadEnabled: false },
        emptyLuckyWheelDay(),
        emptyLuckyWheelWeek(true),
        1,
        openAt,
      );
      assert.ok(weights[1] > 0);
      assert.ok(weights[2] > 0);
      assert.ok(weights[3] > 0);
      assert.ok(weights[5] > 0);
      assert.ok(weights[6] > 0);
      assert.equal(weights[7], 0);
    }
  });

  it("lets tester odds keep prizes outside bar hours", () => {
    const tester = luckyWheelTesterSectorWeights(LUCKY_WHEEL_DEFAULT_CONFIG);
    assert.ok(tester[1] > 0);
    assert.ok(tester[2] > 0);
    assert.ok(tester[3] > 0);
    assert.ok(tester[5] > 0);
    assert.ok(tester[6] > 0);
    assert.equal(tester[7], 0);
    assert.equal(isLuckyWheelBonusHoursOpen(LUCKY_WHEEL_DEFAULT_CONFIG, ict("2027-01-01T10:00:00")), false);
  });
});
