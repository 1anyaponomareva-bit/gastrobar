import assert from "node:assert/strict";
import { test } from "node:test";
import {
  allocateCostShares,
  allocateOutputCosts,
  processingWasteSummary,
  qtyAsKg,
  sharesSumOk,
} from "./processingCost";

test("Basa fillet trim: mass waste 30 g = 3%", () => {
  const waste = processingWasteSummary(
    [{ qty: 1000, unit: "g" }],
    [
      { qty: 850, unit: "g" },
      { qty: 120, unit: "g" },
    ],
  );
  assert.equal(waste.massComparable, true);
  assert.equal(waste.inputKg, 1);
  assert.equal(waste.outputKg, 0.97);
  assert.equal(waste.wasteKg, 0.03);
  assert.ok(Math.abs((waste.wastePct ?? 0) - 3) < 1e-6);
  assert.ok(Math.abs((waste.yieldPct ?? 0) - 97) < 1e-6);
});

test("mass allocation for 850g / 120g ≈ 87.63% / 12.37%", () => {
  const shares = allocateCostShares(
    [
      { qty: 850, unit: "g" },
      { qty: 120, unit: "g" },
    ],
    "mass",
  );
  assert.ok(sharesSumOk(shares));
  assert.ok(Math.abs(shares[0]! - (850 / 970) * 100) < 1e-4);
  assert.ok(Math.abs(shares[1]! - (120 / 970) * 100) < 1e-4);
});

test("manual 90/10 allocation preserves total cost", () => {
  const shares = allocateCostShares(
    [
      { qty: 850, unit: "g", cost_share_pct: 90 },
      { qty: 120, unit: "g", cost_share_pct: 10 },
    ],
    "manual",
  );
  assert.deepEqual(shares, [90, 10]);
  const costs = allocateOutputCosts(100_000, true, [
    { qty: 850, cost_share_pct: 90 },
    { qty: 120, cost_share_pct: 10 },
  ]);
  assert.equal(costs[0]!.cost_amount, 90_000);
  assert.equal(costs[1]!.cost_amount, 10_000);
  assert.equal((costs[0]!.cost_amount ?? 0) + (costs[1]!.cost_amount ?? 0), 100_000);
});

test("pcs + kg is not mass-comparable", () => {
  const waste = processingWasteSummary(
    [{ qty: 1, unit: "kg" }],
    [{ qty: 10, unit: "pcs" }],
  );
  assert.equal(waste.massComparable, false);
  assert.equal(waste.wasteKg, null);
});

test("output exceeding input is flagged, waste not negative", () => {
  const waste = processingWasteSummary([{ qty: 1, unit: "kg" }], [{ qty: 1.2, unit: "kg" }]);
  assert.equal(waste.outputExceedsInput, true);
  assert.equal(waste.wasteKg, 0);
});

test("qtyAsKg converts g and kg", () => {
  assert.equal(qtyAsKg(500, "g"), 0.5);
  assert.equal(qtyAsKg(2, "kg"), 2);
  assert.equal(qtyAsKg(2, "pcs"), null);
});

test("single output always 100% share", () => {
  const shares = allocateCostShares([{ qty: 5, unit: "kg" }], "mass");
  assert.deepEqual(shares, [100]);
});
