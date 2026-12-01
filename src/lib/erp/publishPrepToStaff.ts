import type { StoredRecipes } from "@/data/recipes";
import type { ErpProduct, ErpRecipe, ErpState } from "./types";
import { erpLocalMode } from "./localDb";
import { readStoredRecipes, writeStoredRecipes } from "@/lib/recipes-admin/storage";
import {
  mergeErpPrepsIntoStored,
  prepPublishFromSaved,
  publishedPrepRecipe,
  staffCardsFromErpPreps,
  staffRecipeForErpProduct,
  staffRecipeFromPrep,
  upsertStaffRecipe,
} from "./prepStaffRecipe";

export function recipeById(recipes: ErpRecipe[] | undefined, id: string): ErpRecipe | null {
  return recipes?.find((recipe) => recipe.id === id) ?? null;
}

/** Draft in progress, else the active card, else the newest version. */
export function latestPrepRecipe(recipes: ErpRecipe[] | undefined, productId: string): ErpRecipe | null {
  const list = (recipes ?? []).filter((recipe) => recipe.product_id === productId);
  if (!list.length) return null;
  return list.find((recipe) => recipe.status === "draft") ?? list.find((recipe) => recipe.status === "active") ?? [...list].sort((a, b) => b.version - a.version)[0];
}

export async function publishSavedPrepToStaff(
  recipe: ErpRecipe,
  products: ErpProduct[],
  prepTabs?: ErpState["prepTabs"],
): Promise<string | null> {
  const product = products.find((row) => row.id === recipe.product_id);
  if (!product) return null;
  const input = prepPublishFromSaved(product, recipe, products, prepTabs);
  return writeStaffRecipe(staffRecipeFromPrep(input));
}

export async function publishPrepStateToStaff(
  recipeId: string,
  state: Pick<ErpState, "recipes" | "products" | "prepTabs">,
): Promise<string | null> {
  const recipe = recipeById(state.recipes, recipeId);
  if (!recipe) return null;
  return publishSavedPrepToStaff(recipe, state.products, state.prepTabs);
}

export async function publishProductPrepToStaff(
  productId: string,
  state: Pick<ErpState, "recipes" | "products" | "prepTabs">,
): Promise<string | null> {
  const product = state.products.find((row) => row.id === productId);
  if (!product) return null;
  const recipe = publishedPrepRecipe(state.recipes, productId) ?? latestPrepRecipe(state.recipes, productId);
  if (recipe) return publishSavedPrepToStaff(recipe, state.products, state.prepTabs);
  return writeStaffRecipe(staffRecipeForErpProduct(product, state.recipes, state.products, state.prepTabs));
}

async function writeStaffRecipe(mapped: ReturnType<typeof staffRecipeFromPrep>): Promise<string | null> {
  if (erpLocalMode()) return mapped.id;
  try {
    const stored = await readStoredRecipes();
    const next = upsertStaffRecipe(stored, mapped);
    // Memory cache updates inside writeStoredRecipes immediately; do not block ERP save on Storage.
    void writeStoredRecipes(next.stored).catch((error) => console.error("[erp] staff recipes upsert", error));
    return next.id;
  } catch (error) {
    console.error("[erp] staff recipes upsert", error);
    return null;
  }
}

function erpLinkedFingerprint(stored: StoredRecipes): string {
  // Cheap change check for GET /api/recipes/overrides — avoid double JSON.stringify of full cards.
  return stored.recipes
    .filter((recipe) => recipe.erpProductId)
    .map((recipe) => {
      const name = recipe.name;
      return [
        recipe.id,
        recipe.erpProductId,
        recipe.hidden ? 1 : 0,
        recipe.photo ?? "",
        name?.en ?? "",
        name?.vn ?? "",
        name?.ru ?? "",
        recipe.kind ?? "",
        recipe.ingredients.length,
        recipe.steps.length,
        recipe.ingredients.map((row) => `${row.amount}:${row.unit}`).join(","),
      ].join("|");
    })
    .join(";");
}

/** Merge every live ERP prep into the Recipes JSON so kitchen sees cards without GET IN APP. */
export async function applyErpPrepsToStoredRecipes(
  stored: StoredRecipes,
  products: ErpProduct[],
  recipes: ErpRecipe[],
  prepTabs?: ErpState["prepTabs"],
  opts?: { persist?: boolean },
): Promise<StoredRecipes> {
  const next = mergeErpPrepsIntoStored(stored, staffCardsFromErpPreps(products, recipes, prepTabs));
  if (erpLocalMode()) return next;
  const persist = opts?.persist !== false;
  if (!persist) return next;
  try {
    if (erpLinkedFingerprint(stored) !== erpLinkedFingerprint(next)) {
      // Do not block the kitchen response on Storage upload.
      void writeStoredRecipes(next).catch((error) => console.error("[erp] staff recipes sync", error));
    }
  } catch (error) {
    console.error("[erp] staff recipes sync", error);
  }
  return next;
}
