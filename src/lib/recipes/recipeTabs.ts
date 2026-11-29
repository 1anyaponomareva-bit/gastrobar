import { recipeText, type LocalizedText, type Recipe, type RecipeKind, type RecipeLang } from "@/data/recipes";

/** Prep categories from ERP «Категории полуфабрикатов» (erp_prep_tabs). */
export type RecipePrepCategory = {
  code: string;
  sort: number;
  name: LocalizedText;
};

const BUILTIN_ORDER = ["dish", "sauce", "prep"] as const;

function categoryLabel(categories: RecipePrepCategory[] | null | undefined, code: string, lang: RecipeLang): string {
  const match = (categories ?? []).find((row) => row.code === code);
  if (!match) return "";
  return recipeText(match.name, lang);
}

/** Tabs for Recipes/Cards: Dishes + categories from ERP prep tabs (fallback: built-in + kinds on cards). */
export function recipeSectionTabs(
  recipes: Recipe[],
  categories?: RecipePrepCategory[] | null,
): RecipeKind[] {
  const present = new Set(recipes.map((recipe) => String(recipe.kind || "prep")));
  const tabs: RecipeKind[] = ["dish"];

  if (categories?.length) {
    const ordered = [...categories].sort((a, b) => a.sort - b.sort || a.code.localeCompare(b.code));
    for (const cat of ordered) {
      const code = String(cat.code || "").trim().toLowerCase();
      if (!code || code === "dish" || tabs.includes(code)) continue;
      tabs.push(code);
    }
  } else {
    for (const code of BUILTIN_ORDER) {
      if (code === "dish") continue;
      if (code === "prep" || code === "sauce" || present.has(code)) tabs.push(code);
    }
  }

  for (const code of [...present].sort()) {
    if (code === "dish" || tabs.includes(code)) continue;
    tabs.push(code);
  }
  return tabs;
}

export function recipeSectionLabel(
  kind: string,
  recipes: Recipe[],
  lang: RecipeLang,
  t: (key: string) => string,
  categories?: RecipePrepCategory[] | null,
): string {
  const code = String(kind || "prep");
  if (code === "dish") return t("recipes_tab_dish");

  const fromCatalog = categoryLabel(categories, code, lang);
  if (fromCatalog) return fromCatalog;

  if (code === "sauce") return t("recipes_tab_sauce");
  if (code === "prep") return t("recipes_tab_prep");
  const labeled = recipes.find((recipe) => recipe.kind === code && recipe.kindLabel);
  if (labeled?.kindLabel) {
    const text = recipeText(labeled.kindLabel, lang);
    if (text) return text;
  }
  return code.replace(/[-_]+/g, " ");
}

export function recipeCategoryBadge(
  kind: string,
  recipes: Recipe[],
  lang: RecipeLang,
  t: (key: string) => string,
  categories?: RecipePrepCategory[] | null,
): string {
  const code = String(kind || "prep");
  if (code === "dish") return t("recipes_category_dish");

  const fromCatalog = categoryLabel(categories, code, lang);
  if (fromCatalog) return fromCatalog;

  if (code === "sauce") return t("recipes_category_sauce");
  if (code === "prep") return t("recipes_category_prep");
  return recipeSectionLabel(code, recipes, lang, t, categories);
}

export function prepCategoriesFromErp(
  tabs: Array<{ code: string; sort: number; name_en: string; name_vn: string; name_ru: string; archived_at?: string | null }> | null | undefined,
): RecipePrepCategory[] {
  return (tabs ?? [])
    .filter((tab) => !tab.archived_at)
    .map((tab) => ({
      code: String(tab.code || "").trim().toLowerCase(),
      sort: tab.sort,
      name: {
        en: tab.name_en || tab.code,
        ru: tab.name_ru || tab.name_en || tab.code,
        vn: tab.name_vn || tab.name_en || tab.code,
      },
    }))
    .filter((tab) => tab.code && tab.code !== "dish")
    .sort((a, b) => a.sort - b.sort || a.code.localeCompare(b.code));
}
