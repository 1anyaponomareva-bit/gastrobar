import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  effectiveLuckyWheelWinStatus,
  luckyWheelWinIsCurrentlyActive,
} from "./luckyWheelConfig";
import {
  posterTestWheelLatestWinStatusForGuest,
  posterTestWheelShouldShowStoredWinTicket,
} from "./luckyWheelGuestDisplay";

const nowMs = Date.parse("2027-01-01T14:00:00.000Z");
const twoHoursLater = nowMs + 2 * 60 * 60 * 1000;
const justExpired = nowMs - 1;

describe("lucky wheel prize expiry status", () => {
  it("keeps a 2-hour prize active until expiresAt", () => {
    assert.equal(effectiveLuckyWheelWinStatus("active", twoHoursLater, nowMs), "active");
    assert.equal(
      luckyWheelWinIsCurrentlyActive({ status: "active", expiresAt: twoHoursLater }, nowMs),
      true,
    );
  });

  it("treats a prize as expired after 2 hours even if the row is still active", () => {
    assert.equal(effectiveLuckyWheelWinStatus("active", justExpired, nowMs), "expired");
    assert.equal(
      luckyWheelWinIsCurrentlyActive({ status: "active", expiresAt: justExpired }, nowMs),
      false,
    );
  });

  it("does not revive redeemed or cancelled prizes", () => {
    assert.equal(effectiveLuckyWheelWinStatus("redeemed", twoHoursLater, nowMs), "redeemed");
    assert.equal(effectiveLuckyWheelWinStatus("cancelled", twoHoursLater, nowMs), "cancelled");
    assert.equal(
      luckyWheelWinIsCurrentlyActive({ status: "redeemed", expiresAt: twoHoursLater, redeemed: true }, nowMs),
      false,
    );
  });
});

describe("guest wheel stored ticket display", () => {
  it("shows the stored ticket only while the prize is still active", () => {
    assert.equal(
      posterTestWheelShouldShowStoredWinTicket({
        activeWin: { status: "active", expiresAt: twoHoursLater },
        nowMs,
      }),
      true,
    );
  });

  it("does not bring back an expired infusion ticket when the wheel is opened again", () => {
    assert.equal(
      posterTestWheelShouldShowStoredWinTicket({
        activeWin: { status: "expired", expiresAt: justExpired },
        nowMs,
      }),
      false,
    );
    assert.equal(
      posterTestWheelShouldShowStoredWinTicket({
        activeWin: { status: "active", expiresAt: justExpired },
        nowMs,
      }),
      false,
    );
    assert.equal(
      posterTestWheelLatestWinStatusForGuest({ status: "active", expiresAt: justExpired }, nowMs),
      "expired",
    );
  });

  it("does not bring back a redeemed prize as a current win", () => {
    assert.equal(
      posterTestWheelShouldShowStoredWinTicket({
        activeWin: { status: "redeemed", expiresAt: twoHoursLater, redeemed: true },
        nowMs,
      }),
      false,
    );
    assert.equal(
      posterTestWheelLatestWinStatusForGuest(
        { status: "redeemed", expiresAt: twoHoursLater, redeemed: true },
        nowMs,
      ),
      "redeemed",
    );
  });

  it("does not keep an expired prize on screen in tester mode", () => {
    assert.equal(
      posterTestWheelShouldShowStoredWinTicket({
        testMode: true,
        activeWin: { status: "active", expiresAt: justExpired },
        nowMs,
      }),
      false,
    );
  });
});
