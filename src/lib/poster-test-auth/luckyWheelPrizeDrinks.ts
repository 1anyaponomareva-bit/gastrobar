/** Poster-test wheel prize drinks. Toucan stays on the menu, but a beer win is Sapporo only. */
export const LUCKY_WHEEL_COCKTAIL_MIN_VND = 120_000;
export const LUCKY_WHEEL_COCKTAIL_MAX_VND = 140_000;

export type LuckyWheelPrizeDrink = {
  id: string;
  name?: string | null;
  price?: string | number | null;
  barSubcategory?: string | null;
};

export function luckyWheelDrinkPriceVnd(price: string | number | null | undefined): number | null {
  const value = typeof price === "number" ? price : Number(String(price ?? "").replace(/[^\d.]/g, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value);
}

export function isLuckyWheelToucanBeer(item: LuckyWheelPrizeDrink): boolean {
  return item.id.startsWith("toucan-") || /toucan/i.test(item.name ?? "");
}

export function isLuckyWheelBeerPrizeDrink(item: LuckyWheelPrizeDrink): boolean {
  return item.barSubcategory === "beer" && !isLuckyWheelToucanBeer(item);
}

export function isLuckyWheelCocktailPrizeDrink(item: LuckyWheelPrizeDrink): boolean {
  if (item.barSubcategory !== "cocktail") return false;
  const price = luckyWheelDrinkPriceVnd(item.price);
  return price !== null && price >= LUCKY_WHEEL_COCKTAIL_MIN_VND && price <= LUCKY_WHEEL_COCKTAIL_MAX_VND;
}

export function isLuckyWheelPrizeDrink(prizeKind: string | null | undefined, item: LuckyWheelPrizeDrink): boolean {
  if (prizeKind === "beer") return isLuckyWheelBeerPrizeDrink(item);
  if (prizeKind === "cocktail") return isLuckyWheelCocktailPrizeDrink(item);
  return false;
}

export function luckyWheelPrizeDrinkRuleKey(
  prizeKind: string | null | undefined,
): "lucky_wheel_prize_beer_rule" | "lucky_wheel_prize_cocktail_rule" | null {
  if (prizeKind === "beer") return "lucky_wheel_prize_beer_rule";
  if (prizeKind === "cocktail") return "lucky_wheel_prize_cocktail_rule";
  return null;
}
