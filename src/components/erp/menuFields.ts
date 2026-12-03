import { DEFAULT_MENU_PRICE_SOURCE, LOSS_METHODS, type CostContext, type LossPcts, type MenuPriceSource } from "@/lib/erp/costing";
import {
  NONE_CATEGORY_ID,
  sortCategoriesByOnScreenName,
  withUncategorizedLast,
} from "@/lib/erp/categoryOrder";
import { isIngredientCategoryRow, isProductDishCategoryRow } from "@/lib/erp/ingredientCategoryStats";
import { dishCost, menuCostContext } from "@/lib/erp/menu";
import { dishMainChannelFinance } from "./DishChannelFinance";
import { productLabel, type ProductNameFields } from "@/lib/erp/productName";
import type { ErpCategory, ErpDish, ErpProduct, ErpState } from "@/lib/erp/types";
import { T, erpLang, locale } from "./i18n";

/** Shared erp_categories tree split by usage (no separate DB kind column). */
export type CategoryCatalogScope = "ingredient" | "product_dish" | "all";

export type CategoryUsageRefs = {
  products: Pick<ErpProduct, "category_id" | "type" | "archived_at">[];
  dishes: Pick<ErpDish, "category_id" | "archived_at">[];
};

function categoryInScope(categoryId: string, scope: CategoryCatalogScope, usage?: CategoryUsageRefs): boolean {
  if (scope === "all" || !usage) return true;
  return scope === "ingredient"
    ? isIngredientCategoryRow(categoryId, usage.products, usage.dishes)
    : isProductDishCategoryRow(categoryId, usage.products, usage.dishes);
}

/**
 * Field map for the Menu UI. Agreed with Agent 3:
 * GASTROBAR-menu-logic/docs/erp-menu-api-contract.md
 *
 * Poster tab            → existing source
 * Товары                → erp_products.type = finished (resale; Agent 1 tovary.md). Sale price is not on products yet.
 * Блюда (Dishes)        → erp_dishes + erp_dish_lines (sellable menu item; price lives here)
 * Полуфабрикаты         → erp_products.type = semi_finished + erp_recipes
 * Ингредиенты           → erp_products (ingredient/packaging/consumable); classify by category + pack supplier, not type
 * Контроль фудкоста     → dishCost / menuCostContext (`src/lib/erp/menu.ts`)
 * Категории (оба дерева)→ erp_categories (one table — do not invent a second)
 * Точки продаж          → erp_locations (Online Kitchen, Food Truck). Not workshops.
 * Цехи / Prep Kitchen   → future Production module; not this Menu tab
 */
export const MENU_CONTRACT = {
  dishCategoryField: "category_id" as const,
  productCategoryField: "category_id" as const,
  workshopField: null,
  locationField: "location_id" as const,
  sharedCategories: true,
};

/** Poster list filter «Заведение» — radio, cannot clear. Selecting does not filter until availability exists. */
export const POSTER_VENUES = [
  { id: "GASTROBAR", label: "GASTROBAR" },
  { id: "FOODTRUCK", label: "FOODTRUCK" },
  { id: "PREP KITCHEN", label: "PREP KITCHEN" },
  { id: "ONLINE KITCHEN", label: "ONLINE KITCHEN" },
] as const;

/** Poster «Цех приготовления» on the add form. Not erp_warehouses. */
export const POSTER_WORKSHOPS = ["Без цеха", "GASTROBAR", "GASTROFOOD", "GASTROTRUCK WORKSHOP"] as const;

export const INGREDIENT_TYPES = ["ingredient", "packaging", "consumable"] as const;

export type IngredientType = (typeof INGREDIENT_TYPES)[number];

export function isIngredientType(type: string | null | undefined): type is IngredientType {
  return Boolean(type && (INGREDIENT_TYPES as readonly string[]).includes(type));
}

/** Visible label for erp_products.brand on Menu ingredients. Internal field stays `brand`. */
export function productBrandFieldLabel(type: string | null | undefined) {
  return isIngredientType(type)
    ? T("Характеристики", "Characteristics", "Đặc tính")
    : T("Бренд", "Brand", "Thương hiệu");
}

/** Pack SKU on фасовка rows (`erp_product_packs.code`). Not slug `code`, not product-level `erp_products.product_code` (that field is hidden on the ingredient card). */
export function productCodeFieldLabel() {
  return T("Код товара", "Product code", "Mã hàng");
}

export function dishTitle(dish: Pick<ErpDish, "name_en" | "name_vn">) {
  return dish.name_vn && dish.name_vn !== dish.name_en ? `${dish.name_en} / ${dish.name_vn}` : dish.name_en;
}

export function categoryLabel(category: ProductNameFields | undefined) {
  if (!category) return "—";
  return productLabel(category);
}

/** A–Z by the on-screen name (VN when the UI language is VN). Ignores the stored drag `sort`. */
export function sortCategoriesByLabel<T extends ProductNameFields>(categories: readonly T[]): T[] {
  return sortCategoriesByOnScreenName(categories, erpLang());
}

export function visibleCategories(
  categories: ErpCategory[],
  opts?: { scope?: CategoryCatalogScope } & Partial<CategoryUsageRefs>,
) {
  const scope = opts?.scope ?? "all";
  const usage =
    opts?.products && opts?.dishes ? { products: opts.products, dishes: opts.dishes } : undefined;
  return sortCategoriesByLabel(
    categories.filter((category) => {
      if (category.archived_at || category.deleted_at) return false;
      return categoryInScope(category.id, scope, usage);
    }),
  );
}

export function selectableCategories(
  categories: ErpCategory[],
  selectedId?: string | null,
  opts?: { scope?: CategoryCatalogScope } & Partial<CategoryUsageRefs>,
) {
  const scope = opts?.scope ?? "all";
  const usage =
    opts?.products && opts?.dishes ? { products: opts.products, dishes: opts.dishes } : undefined;
  return sortCategoriesByLabel(
    categories.filter((category) => {
      const keepSelected = selectedId != null && category.id === selectedId;
      if (!((!category.archived_at && !category.deleted_at) || keepSelected)) return false;
      if (keepSelected) return true;
      return categoryInScope(category.id, scope, usage);
    }),
  );
}

/** Named categories A–Z, then Uncategorized. */
export function categoryFilterOptions(
  categories: ErpCategory[],
  noneLabel: string,
  opts?: { scope?: CategoryCatalogScope } & Partial<CategoryUsageRefs>,
) {
  return withUncategorizedLast(
    visibleCategories(categories, opts).map((category) => ({ id: category.id, label: categoryLabel(category) })),
    { id: NONE_CATEGORY_ID, label: noneLabel },
  );
}

export function defaultDishCategoryId(
  categories: ErpCategory[],
  usage?: CategoryUsageRefs,
): string {
  const pool = usage
    ? categories.filter(
        (category) =>
          !category.archived_at &&
          !category.deleted_at &&
          isProductDishCategoryRow(category.id, usage.products, usage.dishes),
      )
    : categories.filter((category) => !category.archived_at && !category.deleted_at);
  const main = pool.find((category) => /главн|main screen/i.test(`${category.name_en} ${category.name_vn}`));
  return main?.id ?? pool[0]?.id ?? "";
}

export function costContextOf(state: ErpState, priceSource: MenuPriceSource = DEFAULT_MENU_PRICE_SOURCE): CostContext {
  return menuCostContext(state, priceSource);
}

export function dishEconomics(state: ErpState, ctx: CostContext, dish: ErpDish) {
  const { summary, channels, main: legacyMain } = dishCost(ctx, dish, state.settings, state.channels);
  const finance = dishMainChannelFinance(state.channels, {
    settings: state.settings,
    vatExceptions: state.vatExceptions,
    dish,
    foodCost: summary.foodCost,
    packagingCost: summary.packagingCost,
  });
  const r = finance?.mode !== "incomplete" && finance?.result?.complete ? finance.result : null;
  return {
    summary,
    channels,
    main: legacyMain,
    finance,
    channel: legacyMain,
    channelName: finance?.channel.name ?? legacyMain?.name ?? "—",
    cost: summary.totalCost,
    markup: legacyMain?.markupPct ?? null,
    foodOnPrice: legacyMain?.foodCostOnPricePct ?? null,
    foodCostPct: r?.foodCostPct ?? legacyMain?.foodCostPct ?? null,
    /** Contribution Margin % (Phase 7); not Net Profit. */
    margin: r?.contributionMarginPct ?? null,
    profit: r?.contributionMargin ?? null,
  };
}

export function posterDecimals(value: number, decimals: number) {
  return value.toLocaleString(locale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Poster list: «0% 26% 0% 0% 0% 0%» (defrost first), or «—» when no loss % is stored. Do not invent 0 for empty cards. */
export function lossPercentsText(product: LossPcts): string {
  const values = LOSS_METHODS.map((method) => product[`loss_${method}_pct`]);
  if (values.every((value) => value == null)) return "—";
  return values.map((value) => `${Math.round(Number(value ?? 0))}%`).join(" ");
}

/** Table qty: `0,00 шт` / `0,000 кг` / `0,000 л` (no period on шт in the grid). */
export function posterStockQty(qty: number, unit: string | null | undefined): string {
  if (!unit) return posterDecimals(qty, 3);
  const decimals = unit === "pcs" ? 2 : 3;
  const suffix = unit === "pcs" ? T("шт", "pcs", "cái") : unit === "l" ? T("л", "l", "l") : T("кг", "kg", "kg");
  return `${posterDecimals(qty, decimals)} ${suffix}`;
}

/** Poster cover fallback: 1–3 letters from the dish name. */
export function dishInitials(name: string): string {
  const words = name.replace(/[^A-Za-zА-Яа-яЁё0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "•";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

/**
 * Poster list Наценка: no / zero cost → —; price 0 with cost → -100%; else integer %.
 * Do not show 0% as if the dish had a real markup.
 */
export function posterDishMarkup(cost: number | null, markupPct: number | null, price: number | null): string {
  if (cost == null || cost === 0) return "—";
  if (price === 0) return "-100%";
  if (markupPct == null) return "—";
  return `${Math.round(markupPct)}%`;
}

export function prepsUsingProduct(state: ErpState, productId: string) {
  const active = new Set<string>();
  for (const recipe of state.recipes) {
    if (recipe.status !== "active") continue;
    if (!recipe.lines.some((line) => line.product_id === productId)) continue;
    active.add(recipe.product_id);
  }
  return state.products.filter((product) => product.type === "semi_finished" && !product.archived_at && active.has(product.id));
}
