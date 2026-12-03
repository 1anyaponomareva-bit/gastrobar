import assert from "node:assert/strict";
import { test } from "node:test";
import type { CostProduct, CostRecipe } from "./costing";
import {
  applyOptionToQtyMap,
  computeDishModifierCosts,
  effectiveModifierGroups,
  selectionToSalesModifiers,
  validateModifierSelection,
  type EffectiveModifierOption,
} from "./modifierCosting";
import type { ErpDish, ErpModifierGroup } from "./types";

const products: CostProduct[] = [
  { id: "chicken", type: "ingredient", name_en: "Chicken", name_vn: "", base_unit: "kg", est_unit_cost: 100_000, est_cost_source: "manual" },
  { id: "fries", type: "ingredient", name_en: "French Fries 100G", name_vn: "", base_unit: "kg", est_unit_cost: 40_000, est_cost_source: "manual" },
  { id: "potato", type: "ingredient", name_en: "Homestyle Potatoes 100G", name_vn: "", base_unit: "kg", est_unit_cost: 30_000, est_cost_source: "manual" },
  { id: "sauce-a", type: "ingredient", name_en: "Sauce A", name_vn: "", base_unit: "kg", est_unit_cost: 20_000, est_cost_source: "manual" },
  { id: "sauce-b", type: "ingredient", name_en: "Sauce B", name_vn: "", base_unit: "kg", est_unit_cost: 50_000, est_cost_source: "manual" },
  { id: "box", type: "packaging", name_en: "Box", name_vn: "", base_unit: "pcs", est_unit_cost: 2_000, est_cost_source: "manual" },
  { id: "missing", type: "ingredient", name_en: "No Price Sauce", name_vn: "", base_unit: "kg", est_unit_cost: null, est_cost_source: null },
  { id: "prep-out", type: "semi_finished", name_en: "Prep Side", name_vn: "", base_unit: "kg", est_unit_cost: null, est_cost_source: null },
  { id: "prep-in", type: "ingredient", name_en: "Prep Input", name_vn: "", base_unit: "kg", est_unit_cost: 10_000, est_cost_source: "manual" },
];

const recipes: CostRecipe[] = [
  {
    id: "r1",
    product_id: "prep-out",
    status: "active",
    yield_qty: 1,
    lines: [{ product_id: "prep-in", qty: 1 }],
  },
];

function groupSide(): ErpModifierGroup {
  return {
    id: "g-side",
    code: "choose-your-side",
    name_en: "Choose Your Side",
    name_vn: "",
    selection_type: "single_select",
    is_required: true,
    min_select: 1,
    max_select: 1,
    allow_multiple_quantity: false,
    is_active: true,
    sort: 10,
    archived_at: null,
    options: [
      {
        id: "opt-fries",
        group_id: "g-side",
        code: "fries",
        name_en: "French Fries 100G",
        name_vn: "",
        operation_type: "add",
        price_adjustment: 0,
        is_default: true,
        max_quantity: 1,
        is_active: true,
        sort: 10,
        archived_at: null,
        components: [
          {
            id: "c-fries",
            option_id: "opt-fries",
            product_id: "fries",
            qty: 0.1,
            unit: "kg",
            operation_type: null,
            replacement_target_product_id: null,
            sort: 10,
          },
        ],
      },
      {
        id: "opt-potato",
        group_id: "g-side",
        code: "potato",
        name_en: "Homestyle Potatoes 100G",
        name_vn: "",
        operation_type: "add",
        price_adjustment: 0,
        is_default: false,
        max_quantity: 1,
        is_active: true,
        sort: 20,
        archived_at: null,
        components: [
          {
            id: "c-potato",
            option_id: "opt-potato",
            product_id: "potato",
            qty: 0.1,
            unit: "kg",
            operation_type: null,
            replacement_target_product_id: null,
            sort: 10,
          },
        ],
      },
    ],
  };
}

function groupDressing(): ErpModifierGroup {
  return {
    id: "g-dress",
    code: "choose-your-dressing",
    name_en: "Choose Your Dressing",
    name_vn: "",
    selection_type: "single_select",
    is_required: true,
    min_select: 1,
    max_select: 1,
    allow_multiple_quantity: false,
    is_active: true,
    sort: 20,
    archived_at: null,
    options: [
      {
        id: "opt-sauce-a",
        group_id: "g-dress",
        code: "sauce-a",
        name_en: "Sauce A",
        name_vn: "",
        operation_type: "add",
        price_adjustment: 0,
        is_default: true,
        max_quantity: 1,
        is_active: true,
        sort: 10,
        archived_at: null,
        components: [
          {
            id: "c-sauce-a",
            option_id: "opt-sauce-a",
            product_id: "sauce-a",
            qty: 0.05,
            unit: "kg",
            operation_type: null,
            replacement_target_product_id: null,
            sort: 10,
          },
        ],
      },
      {
        id: "opt-sauce-b",
        group_id: "g-dress",
        code: "sauce-b",
        name_en: "Sauce B",
        name_vn: "",
        operation_type: "add",
        price_adjustment: 0,
        is_default: false,
        max_quantity: 1,
        is_active: true,
        sort: 20,
        archived_at: null,
        components: [
          {
            id: "c-sauce-b",
            option_id: "opt-sauce-b",
            product_id: "sauce-b",
            qty: 0.05,
            unit: "kg",
            operation_type: null,
            replacement_target_product_id: null,
            sort: 10,
          },
        ],
      },
      {
        id: "opt-pref",
        group_id: "g-dress",
        code: "no-dressing",
        name_en: "No dressing",
        name_vn: "",
        operation_type: "preference",
        price_adjustment: 0,
        is_default: false,
        max_quantity: 1,
        is_active: true,
        sort: 30,
        archived_at: null,
        components: [],
      },
    ],
  };
}

function grilledChickenBox(): ErpDish {
  return {
    id: "dish-gcb",
    code: "grilled-chicken-box",
    name_en: "Grilled Chicken Box",
    name_vn: "",
    category_id: null,
    sale_price: 89_000,
    vat_rate: 8,
    note: null,
    archived_at: null,
    rsp_cost_base: null,
    lines: [
      { id: "l1", dish_id: "dish-gcb", line_no: 1, product_id: "chicken", qty: 0.2, note: null },
      { id: "l2", dish_id: "dish-gcb", line_no: 2, product_id: "box", qty: 1, note: null },
    ],
    channel_prices: [],
    modifier_group_links: [
      {
        id: "link-side",
        dish_id: "dish-gcb",
        group_id: "g-side",
        sort: 10,
        is_active: true,
        is_required: null,
        min_select: null,
        max_select: null,
      },
      {
        id: "link-dress",
        dish_id: "dish-gcb",
        group_id: "g-dress",
        sort: 20,
        is_active: true,
        is_required: null,
        min_select: null,
        max_select: null,
      },
    ],
    modifier_option_overrides: [],
  };
}

const close = (a: number | null, b: number, eps = 1e-6) => {
  assert.ok(a != null, `expected ${b}, got null`);
  assert.ok(Math.abs((a as number) - b) < eps, `${a} ≈ ${b}`);
};

test("ADD options change Selected cost; free option still carries component cost", () => {
  const dish = grilledChickenBox();
  const groups = [groupSide(), groupDressing()];
  const friesA = computeDishModifierCosts({
    dish,
    groups,
    products,
    recipes,
    selection: [
      { option_id: "opt-fries", qty: 1 },
      { option_id: "opt-sauce-a", qty: 1 },
    ],
  });
  // chicken 0.2*100k + box 2k + fries 0.1*40k + sauceA 0.05*20k = 20k+2k+4k+1k = 27k
  close(friesA.selected.totalCost, 27_000);
  close(friesA.selected.foodCost, 25_000);
  close(friesA.selected.packagingCost, 2_000);
  assert.equal(friesA.selectedPriceAdjustment, 0);

  const potatoB = computeDishModifierCosts({
    dish,
    groups,
    products,
    recipes,
    selection: [
      { option_id: "opt-potato", qty: 1 },
      { option_id: "opt-sauce-b", qty: 1 },
    ],
  });
  // chicken 20k + box 2k + potato 3k + sauceB 2.5k = 27.5k
  close(potatoB.selected.totalCost, 27_500);
  assert.ok(potatoB.selected.totalCost !== friesA.selected.totalCost);
});

test("Base ignores modifiers; Default uses is_default; MaxIncluded uses free options", () => {
  const dish = grilledChickenBox();
  const groups = [groupSide(), groupDressing()];
  const result = computeDishModifierCosts({ dish, groups, products, recipes });
  close(result.base.totalCost, 22_000); // chicken + box only
  // defaults: fries + sauce-a → 27_000
  close(result.default.totalCost, 27_000);
  // required free groups → rsp base maximum_included_cost
  assert.equal(result.rspCostBase, "maximum_included_cost");
  // max included picks last free option per single_select group: potato + sauce-b (pref skipped for onlyFree filter... preference is filtered when onlyFree because operation preference returns !onlyFree which is false)
  // onlyFree filter: preference returns !onlyFree = false, so excluded. sauce-b is last free add.
  close(result.maximumIncluded.totalCost, 27_500);
});

test("REPLACE and REMOVE adjust qty map", () => {
  const map = new Map<string, number>([
    ["chicken", 0.2],
    ["fries", 0.1],
  ]);
  const replaceOpt: EffectiveModifierOption = {
    id: "opt-rep",
    group_id: "g",
    code: "rep",
    name_en: "Swap fries → potato",
    name_vn: "",
    operation_type: "replace",
    price_adjustment: 0,
    is_default: false,
    max_quantity: 1,
    is_active: true,
    sort: 1,
    archived_at: null,
    components: [
      {
        id: "c1",
        option_id: "opt-rep",
        product_id: "potato",
        qty: 0.1,
        unit: "kg",
        operation_type: "replace",
        replacement_target_product_id: "fries",
        sort: 1,
      },
    ],
    effective_price_adjustment: 0,
    effective_is_default: false,
    effective_is_available: true,
    effective_components: [
      {
        id: "c1",
        option_id: "opt-rep",
        product_id: "potato",
        qty: 0.1,
        unit: "kg",
        operation_type: "replace",
        replacement_target_product_id: "fries",
        sort: 1,
      },
    ],
  };
  applyOptionToQtyMap(map, replaceOpt, 1);
  assert.equal(map.get("fries"), undefined);
  assert.equal(map.get("potato"), 0.1);

  const removeOpt: EffectiveModifierOption = {
    ...replaceOpt,
    id: "opt-rm",
    operation_type: "remove",
    components: [],
    effective_components: [
      {
        id: "c2",
        option_id: "opt-rm",
        product_id: "chicken",
        qty: 0.05,
        unit: "kg",
        operation_type: "remove",
        replacement_target_product_id: "chicken",
        sort: 1,
      },
    ],
  };
  applyOptionToQtyMap(map, removeOpt, 1);
  assert.equal(map.get("chicken"), 0.15);
});

test("PREFERENCE has zero cost impact and maps to preference op", () => {
  const dish = grilledChickenBox();
  const groups = [groupSide(), groupDressing()];
  const withPref = computeDishModifierCosts({
    dish,
    groups,
    products,
    recipes,
    selection: [
      { option_id: "opt-fries" },
      { option_id: "opt-pref" },
    ],
  });
  // chicken + box + fries only
  close(withPref.selected.totalCost, 26_000);

  const effective = effectiveModifierGroups(dish, groups);
  const mods = selectionToSalesModifiers(effective, [
    { option_id: "opt-fries" },
    { option_id: "opt-pref" },
  ]);
  assert.ok(mods.some((m) => m.op === "preference"));
  assert.ok(mods.some((m) => m.op === "add" && m.product_id === "fries"));
});

test("Missing cost stays incomplete (not 0)", () => {
  const dish = grilledChickenBox();
  const groups = [groupSide(), groupDressing()];
  groups[1].options.push({
    id: "opt-missing",
    group_id: "g-dress",
    code: "missing",
    name_en: "No Price Sauce",
    name_vn: "",
    operation_type: "add",
    price_adjustment: 0,
    is_default: false,
    max_quantity: 1,
    is_active: true,
    sort: 90,
    archived_at: null,
    components: [
      {
        id: "c-missing",
        option_id: "opt-missing",
        product_id: "missing",
        qty: 0.05,
        unit: "kg",
        operation_type: null,
        replacement_target_product_id: null,
        sort: 10,
      },
    ],
  });
  const result = computeDishModifierCosts({
    dish,
    groups,
    products,
    recipes,
    selection: [{ option_id: "opt-fries" }, { option_id: "opt-missing" }],
  });
  assert.equal(result.selected.complete, false);
  assert.equal(result.selected.totalCost, null);
  assert.equal(result.incomplete, true);
  assert.ok(result.missing.includes("No Price Sauce"));
});

test("Nested prep explosion via costLine", () => {
  const dish = grilledChickenBox();
  const groups = [groupSide()];
  groups[0].options[0].components[0].product_id = "prep-out";
  const result = computeDishModifierCosts({
    dish,
    groups,
    products,
    recipes,
    selection: [{ option_id: "opt-fries" }],
  });
  // chicken 20k + box 2k + prep 0.1 * (10k) = 23k
  close(result.selected.totalCost, 23_000);
});

test("validateModifierSelection enforces required/min/max", () => {
  const dish = grilledChickenBox();
  const effective = effectiveModifierGroups(dish, [groupSide(), groupDressing()]);
  const bad = validateModifierSelection(effective, []);
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => e.code === "required_group"));

  const good = validateModifierSelection(effective, [
    { option_id: "opt-fries" },
    { option_id: "opt-sauce-a" },
  ]);
  assert.equal(good.ok, true);
});

test("Dishes without modifier groups keep base cost only (regression)", () => {
  const dish: ErpDish = {
    ...grilledChickenBox(),
    modifier_group_links: [],
  };
  const result = computeDishModifierCosts({
    dish,
    groups: [groupSide(), groupDressing()],
    products,
    recipes,
  });
  close(result.base.totalCost, 22_000);
  close(result.selected.totalCost, 22_000);
  close(result.default.totalCost, 22_000);
  assert.equal(result.rspCostBase, "default_cost");
});
