import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSelectedDishConfiguration, configurationToSalesModifiers } from "./modifierSelection";
import type { ErpDish, ErpModifierGroup } from "./types";

const groups: ErpModifierGroup[] = [
  {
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
            id: "c1",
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
            id: "c2",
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
  },
  {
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
        id: "opt-a",
        group_id: "g-dress",
        code: "a",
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
            id: "c3",
            option_id: "opt-a",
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
        id: "opt-pref",
        group_id: "g-dress",
        code: "none",
        name_en: "No dressing",
        name_vn: "",
        operation_type: "preference",
        price_adjustment: 0,
        is_default: false,
        max_quantity: 1,
        is_active: true,
        sort: 20,
        archived_at: null,
        components: [],
      },
    ],
  },
];

const dish: ErpDish = {
  id: "dish-gcb",
  code: "gcb",
  name_en: "Grilled Chicken Box",
  name_vn: "",
  category_id: null,
  sale_price: 89_000,
  vat_rate: 8,
  note: null,
  archived_at: null,
  lines: [],
  channel_prices: [],
  modifier_group_links: [
    {
      id: "l1",
      dish_id: "dish-gcb",
      group_id: "g-side",
      sort: 10,
      is_active: true,
      is_required: null,
      min_select: null,
      max_select: null,
    },
    {
      id: "l2",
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

test("Grilled Chicken Box: 4 configs map to sales modifiers jsonb", () => {
  const configs = [
    ["opt-fries", "opt-a"],
    ["opt-fries", "opt-pref"],
    ["opt-potato", "opt-a"],
    ["opt-potato", "opt-pref"],
  ] as const;

  for (const [side, dress] of configs) {
    const configuration = buildSelectedDishConfiguration("dish-gcb", [
      { option_id: side },
      { option_id: dress },
    ]);
    const mapped = configurationToSalesModifiers(dish, groups, configuration);
    assert.equal(mapped.ok, true);
    assert.ok(mapped.modifiers.some((m) => m.op === "add"));
    if (dress === "opt-pref") {
      assert.ok(mapped.modifiers.some((m) => m.op === "preference"));
    }
  }
});

test("Server-style validate rejects empty required selection", () => {
  const mapped = configurationToSalesModifiers(
    dish,
    groups,
    buildSelectedDishConfiguration("dish-gcb", []),
  );
  assert.equal(mapped.ok, false);
  assert.ok(mapped.errors.some((e) => e.code === "required_group"));
});
