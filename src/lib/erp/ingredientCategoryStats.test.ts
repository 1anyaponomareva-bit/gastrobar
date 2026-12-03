import assert from "node:assert/strict";
import { test } from "node:test";
import { isIngredientCategoryRow, isProductDishCategoryRow } from "./ingredientCategoryStats";

const products = [
  { id: "vodka", category_id: "alcohol", type: "ingredient", archived_at: null },
  { id: "bun", category_id: "hotdogs", type: "finished", archived_at: null },
  { id: "empty-only", category_id: null, type: "ingredient", archived_at: null },
] as const;

const dishes = [{ id: "dog", category_id: "hotdogs", archived_at: null }] as const;

test("Alcohol stays ingredient-only and off goods/dish pickers", () => {
  assert.equal(isIngredientCategoryRow("alcohol", products as never, dishes as never), true);
  assert.equal(isProductDishCategoryRow("alcohol", products as never, dishes as never), false);
});

test("POS / dish categories stay off ingredient list", () => {
  assert.equal(isIngredientCategoryRow("hotdogs", products as never, dishes as never), false);
  assert.equal(isProductDishCategoryRow("hotdogs", products as never, dishes as never), true);
});

test("empty categories remain assignable on both trees", () => {
  assert.equal(isIngredientCategoryRow("unused", products as never, dishes as never), true);
  assert.equal(isProductDishCategoryRow("unused", products as never, dishes as never), true);
});
