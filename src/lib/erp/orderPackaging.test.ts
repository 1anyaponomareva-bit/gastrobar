import assert from "node:assert/strict";
import test from "node:test";
import {
  contentQtyInBaseUnit,
  orderPackTotalContent,
} from "./orderPackaging";

test("contentQtyInBaseUnit: 500 g → 0.5 kg (Hotdog Sausage formula)", () => {
  assert.equal(contentQtyInBaseUnit(500, "g", "kg"), 0.5);
  assert.equal(contentQtyInBaseUnit(0.5, "kg", "kg"), 0.5);
  assert.equal(contentQtyInBaseUnit(500, "ml", "l"), 0.5);
});

test("Hotdog: 1 pack × 0.5 kg = 0.5 kg; 2 packs = 1 kg", () => {
  assert.equal(orderPackTotalContent(1, 0.5, 0), 0.5);
  assert.equal(orderPackTotalContent(2, 0.5, 0), 1);
  assert.equal(orderPackTotalContent(1, 0.5, 0.25), 0.75);
});
