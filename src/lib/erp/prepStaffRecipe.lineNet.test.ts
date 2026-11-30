import assert from "node:assert/strict";
import { test } from "node:test";
import { lineNetQty, staffRecipeFromPrep, toStaffAmount } from "./prepStaffRecipe";

test("lineNetQty prefers positive net over gross", () => {
  assert.equal(lineNetQty({ product_id: "1", qty: 3, net_qty: 2 }, undefined), 2);
});

test("lineNetQty uses gross when net is null", () => {
  assert.equal(lineNetQty({ product_id: "1", qty: 3, net_qty: null }, undefined), 3);
});

test("lineNetQty ignores accidental net 0 when gross > 0", () => {
  assert.equal(lineNetQty({ product_id: "1", qty: 0.43, net_qty: 0 }, undefined), 0.43);
});

test("lineNetQty keeps explicit net 0 when gross empty", () => {
  assert.equal(lineNetQty({ product_id: "1", qty: null, net_qty: 0 }, undefined), 0);
  assert.equal(lineNetQty({ product_id: "1", qty: 0, net_qty: 0 }, undefined), 0);
});

test("staff recipe eggs use net/gross usable qty not stuck at 0", () => {
  const card = staffRecipeFromPrep({
    product: { id: "prep", name_en: "FISH PATTY BREADED", name_vn: "", base_unit: "kg" },
    kind: "prep",
    cardNo: "1",
    cardDate: "2026-01-01",
    photo: "",
    yieldQty: 1,
    yieldPieces: null,
    shelfLifeDays: null,
    storageConditions: "",
    lines: [
      {
        product_id: "egg",
        qty: 0.43,
        net_qty: 0,
        methods: [],
        is_main: false,
      },
    ],
    catalog: [{ id: "egg", name_en: "Eggs", name_vn: "Trứng gà", base_unit: "pcs" }],
    steps: [],
  });
  const eggs = card.ingredients.find((row) => /egg/i.test(row.name.en));
  assert.ok(eggs);
  assert.equal(eggs!.amount, 0.43);
  assert.equal(eggs!.unit, "egg");
});

test("toStaffAmount pcs stays pieces", () => {
  assert.deepEqual(toStaffAmount(3, "pcs"), { amount: 3, unit: "pcs" });
});
