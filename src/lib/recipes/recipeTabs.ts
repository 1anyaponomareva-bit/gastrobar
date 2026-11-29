import { recipeText, type Recipe, type RecipeKind, type RecipeLang } from "@/data/recipes";

const BUILTIN_ORDER = ["dish", "sauce", "prep"] as const;

/** Tabs for Recipes/Cards: Dishes + prep categories that exist (or built-in sauce/prep). */
export function recipeSectionTabs(recipes: Recipe[]): RecipeKind[] {
  const present = new Set(recipes.map((recipe) => String(recipe.kind || "prep")));
  const tabs: RecipeKind[] = [];
  for (const code of BUILTIN_ORDER) {
    if (code === "dish" || code === "prep" || code === "sauce" || present.has(code)) {
      tabs.push(code);
    }
  }
  for (const code of [...present].sort()) {
    if (!tabs.includes(code)) tabs.push(code);
  }
  return tabs;
}

export function recipeSectionLabel(
  kind: string,
  recipes: Recipe[],
  lang: RecipeLang,
  t: (key: string) => string,
): string {
  const code = String(kind || "prep");
  if (code === "dish") return t("recipes_tab_dish");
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
): string {
  const code = String(kind || "prep");
  if (code === "dish") return t("recipes_category_dish");
  if (code === "sauce") return t("recipes_category_sauce");
  if (code === "prep") return t("recipes_category_prep");
  return recipeSectionLabel(code, recipes, lang, t);
}
