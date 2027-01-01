import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guestWheelWinRedeemBlockReason } from "./wheelService";

const ownerId = "owner-user";
const nowMs = Date.parse("2027-01-01T12:00:00.000Z");

function win(overrides: Record<string, unknown> = {}) {
  return {
    user_id: ownerId,
    status: "active",
    expires_at: "2027-01-01T13:30:00.000Z",
    ...overrides,
  };
}

describe("guest wheel redeem guard", () => {
  it("allows only the signed-in owner's active unexpired win", () => {
    assert.equal(guestWheelWinRedeemBlockReason(win(), ownerId, nowMs), null);
  });

  it("refuses another user's win", () => {
    assert.equal(guestWheelWinRedeemBlockReason(win(), "other-user", nowMs), "not_found");
    assert.equal(guestWheelWinRedeemBlockReason(null, ownerId, nowMs), "not_found");
  });

  it("refuses an already redeemed win", () => {
    assert.equal(
      guestWheelWinRedeemBlockReason(win({ status: "redeemed" }), ownerId, nowMs),
      "already_redeemed",
    );
  });

  it("refuses an expired win even if status is still active", () => {
    assert.equal(
      guestWheelWinRedeemBlockReason(win({ status: "expired" }), ownerId, nowMs),
      "expired",
    );
    assert.equal(
      guestWheelWinRedeemBlockReason(
        win({ expires_at: "2027-01-01T11:59:59.000Z" }),
        ownerId,
        nowMs,
      ),
      "expired",
    );
  });

  it("refuses a cancelled or otherwise inactive win", () => {
    assert.equal(
      guestWheelWinRedeemBlockReason(win({ status: "cancelled" }), ownerId, nowMs),
      "not_active",
    );
  });
});
