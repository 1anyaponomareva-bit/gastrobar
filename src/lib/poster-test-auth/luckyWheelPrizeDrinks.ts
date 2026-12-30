/** Poster-test wheel prize drinks. Toucan stays on the menu, but a beer win is Sapporo only. */
export const LUCKY_WHEEL_COCKTAIL_MIN_VND = 120_000;
export const LUCKY_WHEEL_COCKTAIL_MAX_VND = 140_000;

export const LUCKY_WHEEL_DISCOUNT_COCKTAIL_DRINK_IDS = [
  "daiquiri",
  "gimlet",
  "white-russian",
  "whisky-cola",
  "gin-tonic",
  "mojito",
] as const;

export const LUCKY_WHEEL_DISCOUNT_TINCTURE_DRINK_IDS = [
  "pineapple-ginger-honey",
  "limoncello",
  "pineapple-vanilla",
  "orange-cinnamon",
  "grapefruit-rosemary",
  "cranberry",
  "coffee-chocolate",
  "raspberry-rose",
  "mango-passionfruit",
  "passionfruit",
  "apple-strudel",
  "blueberry",
  "cherry-chocolate",
  "strawberry-cream",
  "applekivi",
  "dragonfrukt",
  "lichi",
] as const;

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

export function isLuckyWheelTincturePrizeDrink(item: LuckyWheelPrizeDrink): boolean {
  return item.barSubcategory === "tincture";
}

export function luckyWheelPrizeKindFromBonusType(type: string | null | undefined): string | null {
  if (type === "wheel_tincture") return "tincture";
  if (type === "wheel_beer") return "beer";
  if (type === "wheel_cocktail") return "cocktail";
  if (type === "wheel_d50_cocktail") return "discount_cocktail";
  if (type === "wheel_d50_tincture") return "discount_tincture";
  if (type === "wheel_jackpot") return "jackpot";
  return null;
}

export function isLuckyWheelPrizeDrink(prizeKind: string | null | undefined, item: LuckyWheelPrizeDrink): boolean {
  if (prizeKind === "beer") return isLuckyWheelBeerPrizeDrink(item);
  if (prizeKind === "cocktail" || prizeKind === "discount_cocktail") return isLuckyWheelCocktailPrizeDrink(item);
  if (prizeKind === "tincture" || prizeKind === "discount_tincture") return isLuckyWheelTincturePrizeDrink(item);
  return false;
}

export function luckyWheelPrizeDrinkRuleKey(
  prizeKind: string | null | undefined,
):
  | "lucky_wheel_prize_beer_rule"
  | "lucky_wheel_prize_cocktail_rule"
  | "lucky_wheel_prize_tincture_rule"
  | "lucky_wheel_prize_discount_cocktail_rule"
  | "lucky_wheel_prize_discount_tincture_rule"
  | null {
  if (prizeKind === "beer") return "lucky_wheel_prize_beer_rule";
  if (prizeKind === "cocktail") return "lucky_wheel_prize_cocktail_rule";
  if (prizeKind === "tincture") return "lucky_wheel_prize_tincture_rule";
  if (prizeKind === "discount_cocktail") return "lucky_wheel_prize_discount_cocktail_rule";
  if (prizeKind === "discount_tincture") return "lucky_wheel_prize_discount_tincture_rule";
  return null;
}

export function luckyWheelPrizeTitleKey(
  prizeKind: string | null | undefined,
):
  | "lucky_wheel_sector_tincture"
  | "lucky_wheel_sector_beer"
  | "lucky_wheel_sector_cocktail"
  | "lucky_wheel_sector_discount_cocktail"
  | "lucky_wheel_sector_discount_tincture"
  | "lucky_wheel_sector_jackpot"
  | null {
  if (prizeKind === "tincture") return "lucky_wheel_sector_tincture";
  if (prizeKind === "beer") return "lucky_wheel_sector_beer";
  if (prizeKind === "cocktail") return "lucky_wheel_sector_cocktail";
  if (prizeKind === "discount_cocktail") return "lucky_wheel_sector_discount_cocktail";
  if (prizeKind === "discount_tincture") return "lucky_wheel_sector_discount_tincture";
  if (prizeKind === "jackpot") return "lucky_wheel_sector_jackpot";
  return null;
}
