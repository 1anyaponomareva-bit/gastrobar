import type { MenuItem } from "@/data/menu";
import { FOOD_MENU_CATALOG, type LocalFoodCatalogItem } from "./foodMenuCatalog";
import { POSTER_TEST_BAR_ITEMS } from "./posterTestBarCatalog";

export function normalizePosterLookupKey(value: string): string {
  return value
    .replace(/^\+/, "")
    .toLowerCase()
    .replace(/hot\s*dog/g, "hotdog")
    .replace(/ё/g, "е")
    .replace(/[^a-z0-9а-я]/g, "");
}

const LOCAL_BAR_ITEMS: MenuItem[] = POSTER_TEST_BAR_ITEMS;

const BAR_BY_ID = new Map(LOCAL_BAR_ITEMS.map((item) => [item.id, item]));
const FOOD_BY_ID = new Map(FOOD_MENU_CATALOG.map((item) => [item.id, item]));

const POSTER_ALIAS_TO_LOCAL_ID = new Map<string, string>();

function registerAlias(alias: string, localId: string) {
  const key = normalizePosterLookupKey(alias);
  if (key) POSTER_ALIAS_TO_LOCAL_ID.set(key, localId);
}

function registerLocalItemAliases(localId: string, aliases: string[]) {
  for (const alias of aliases) {
    registerAlias(alias, localId);
  }
}

for (const item of LOCAL_BAR_ITEMS) {
  registerAlias(item.id, item.id);
  registerAlias(item.id.replace(/-/g, " "), item.id);
  registerAlias(item.name, item.id);
}

const BAR_POSTER_ALIASES: Array<[string, string]> = [
  ["БУЛЬВАРДЬЕ", "boulevardier"],
  ["PORN STAR", "pornstar-martini"],
  ["PORNSTAR", "pornstar-martini"],
  ["PORNSTAR MARTINI", "pornstar-martini"],
  ["DAIQUIRI", "daiquiri"],
  ["MARGARITA", "margarita"],
  ["GIMLET", "gimlet"],
  ["CAMPARI SPRITZ", "campari-spritz"],
  ["WHITE RUSSIAN", "white-russian"],
  ["NEW YORK SOUR", "new-york-sour"],
  ["MOJITO", "mojito"],
  ["PALOMA", "paloma"],
  ["NEGRONI", "negroni"],
  ["LONG ISLAND ICED TEA", "long-island"],
  ["WHISKEY COLA", "whisky-cola"],
  ["WHISKY COLA", "whisky-cola"],
  ["GIN TONIC", "gin-tonic"],
  ["APEROL SPRITZ", "aperol"],
  ["TOUCAN - PINK GUAVA", "toucan-pink-guava"],
  ["TOUCAN PINK GUAVA", "toucan-pink-guava"],
  ["TOUCAN - PILSNER", "toucan-golden-pilsner"],
  ["TOUCAN PILSNER", "toucan-golden-pilsner"],
  ["TOUCAN GOLDEN PILSNER", "toucan-golden-pilsner"],
  ["TOUCAN - WHEAT", "toucan-wheat"],
  ["TOUCAN WHEAT", "toucan-wheat"],
  ["БЕЛОЕ ВИНО Passion White Wine Sauvignon Blanc", "passion-white-wine-sauvignon-blanc"],
  ["КРАСНОЕ ВИНО Passion Cabernet Sauvignon", "passion-cabernet-sauvignon"],
  ["КРАСНОЕ ВИНО Passion Classic", "passion-classic-red-wine"],
  ["КРАСНОЕ ВИНО Passion Sweet wine", "passion-sweet-wine"],
  ["ШАМПАНСКОЕ Chateau Dalat Sparkling White Wine", "chateau-dalat-sparkling-white"],
  ["SAPPORO LAGER", "beer-light"],
  ["SAPPORO BLACK", "beer-dark"],
  ["LIMONCELLO", "limoncello"],
  ["PINEAPPLE GINGER HONEY", "pineapple-ginger-honey"],
  ["PINEAPPLE VANILLA", "pineapple-vanilla"],
  ["ORANGE CINNAMON", "orange-cinnamon"],
  ["GRAPEFRUIT ROSEMARY", "grapefruit-rosemary"],
  ["CRANBERRY", "cranberry"],
  ["COFFEE CHOCOLATE", "coffee-chocolate"],
  ["RASPBERRY ROSES", "raspberry-rose"],
  ["RASPBERRY VANILA", "raspberry-rose"],
  ["RASPBERRY VANILLA", "raspberry-rose"],
  ["RASPBERRY", "raspberry-rose"],
  ["MANGO PASSIONFRUIT", "mango-passionfruit"],
  ["PASSION FRUIT", "passionfruit"],
  ["APPLE STRUDEL", "apple-strudel"],
  ["BLUEBERRY", "blueberry"],
  ["CHERRY CHOCOLATE", "cherry-chocolate"],
  ["STRAWBERRY CREAM", "strawberry-cream"],
  ["STRAWBERRY VANILA", "strawberry-cream"],
  ["STRAWBERRY VANILLA", "strawberry-cream"],
  ["STRAWBERRY", "strawberry-cream"],
  ["B52", "b52"],
  ["B-52", "b52"],
  ["COFFEE LIQUEUR KAHLUA", "kahlua"],
  ["+SAMBUCA VACCARI", "sambuca-vaccari"],
  ["SAMBUCA VACCARI", "sambuca-vaccari"],
  ["RHUM CHAUVET", "rhum-chauvet"],
  ["RUM - BACARDI", "bacardi-rum"],
  ["RUM BACARDI", "bacardi-rum"],
  ["BACARDI", "bacardi-rum"],
  ["JAMESON", "jameson"],
  ["VODKA ABSOLUT", "absolut-vodka"],
  ["BAILEYS", "baileys"],
  ["TEQUILA JOSE CUERVO", "jose-cuervo-tequila"],
  ["TEQUILA - OLMECA SILVER", "olmeca-blanco-tequila"],
  ["TEQUILA OLMECA SILVER", "olmeca-blanco-tequila"],
  ["OLMECA BLANCO", "olmeca-blanco-tequila"],
  ["TEQUILA - OLMECA ALTOS PLATA", "olmeca-gold-tequila"],
  ["TEQUILA OLMECA ALTOS PLATA", "olmeca-gold-tequila"],
  ["OLMECA GOLD", "olmeca-gold-tequila"],
  ["JAGERMAISTER", "jagermeister"],
  ["JAGERMEISTER", "jagermeister"],
  ["GIN BOMBAY SAPPHIRE", "bombay-sapphire-gin"],
  ["GIN - GORDONS", "gordons-gin"],
  ["GIN GORDONS", "gordons-gin"],
  ["GORDONS", "gordons-gin"],
  ["GIN HARPOON", "gin-harpoon"],
  ["+HENNESSY VERY SPECIAL", "hennessy-vs"],
  ["HENNESSY VERY SPECIAL", "hennessy-vs"],
  ["JIM BEAM APPLE", "jim-beam-apple"],
  ["JIM BEAM", "jim-beam"],
  ["JACK DANIELS", "jack-daniels"],
  ["COCA-COLA ZERO", "coca-cola-zero"],
  ["COCA-COLA", "coca-cola-can"],
  ["SPRITE", "sprite-can"],
  ["FANTA", "fanta-can"],
  ["MIRINDA", "mirinda-can"],
  ["SCHWEPPES GINGER ALE", "schweppes-red"],
  ["SCHWEPPES TONIС", "schweppes-tonic-yellow"],
  ["SCHWEPPES TONIC", "schweppes-tonic-yellow"],
  ["SCHWEPPES SODA", "schweppes-soda-grey"],
  ["MELON PAPAYA", "lemonade-melon-papaya"],
  ["MELONPAPAYA", "lemonade-melon-papaya"],
  ["LEMONADE MELON PAPAYA", "lemonade-melon-papaya"],
  ["BLUBERRY", "lemonade-blueberry"],
  ["BLUEBERRY LEMONADE", "lemonade-blueberry"],
  ["LEMONADE BLUEBERRY", "lemonade-blueberry"],
  ["MANGOLEMONADE", "lemonade-mango-passionfruit"],
  ["MANGO LEMONADE", "lemonade-mango-passionfruit"],
  ["LEMONADE MANGO PASSION", "lemonade-mango-passionfruit"],
  ["MINT", "lemonade-passionfruit-mint"],
  ["PASSION MINT", "lemonade-passionfruit-mint"],
  ["LEMONADE PASSION MINT", "lemonade-passionfruit-mint"],
  ["ВОДА LA VIE", "water-350"],
  ["PISTACHIOS", "pistachios"],
  ["PEANUTS", "peanuts"],
  ["ФИСТАШКИ", "pistachios"],
  ["АРАХИС", "peanuts"],
];

const FOOD_POSTER_ALIASES: Array<[string, string]> = [
  ["MAYO", "sauce-mayonnaise"],
  ["MAYONNAISE", "sauce-mayonnaise"],
  ["KETCHUP", "sauce-ketchup"],
  ["MUSTARD", "sauce-mustard"],
  ["BBQ", "sauce-bbq"],
  ["SAUCE - BBQ", "sauce-bbq"],
  ["SAUCE BBQ", "sauce-bbq"],
  ["SAUCE - TOMATO&HERBS", "sauce-tomato-herbs"],
  ["SAUCE - TOMATO & HERBS", "sauce-tomato-herbs"],
  ["TOMATO & HERBS", "sauce-tomato-herbs"],
  ["TOMATO HERBS", "sauce-tomato-herbs"],
  ["SAUCE - GREEK", "sauce-greek"],
  ["GREEK SAUCE", "sauce-greek"],
  ["GREEK", "sauce-greek"],
  ["ГРЕЧЕСКИЙ", "sauce-greek"],
  ["МАЙОНЕЗ", "sauce-mayonnaise"],
  ["КЕТЧУП", "sauce-ketchup"],
  ["ГОРЧИЦА", "sauce-mustard"],
  ["БАРБЕКЮ", "sauce-bbq"],
  ["ТОМАТЫ И ТРАВЫ", "sauce-tomato-herbs"],
  ["ШРИРАЧА", "sauce-sriracha"],
  ["СЫРНЫЙ", "sauce-cheese"],
  ["БУРГЕРНЫЙ", "sauce-burger"],
  ["SAUCE - SRIRACHA", "sauce-sriracha"],
  ["SRIRACHA", "sauce-sriracha"],
  ["SAUCE - CHEESE", "sauce-cheese"],
  ["CHEESE SAUCE", "sauce-cheese"],
  ["BURGER SAUCE", "sauce-burger"],
  ["MOZZARELLA STICKS", "mozzarella-sticks"],
  ["CHICKEN NUGGETS", "chicken-nuggets"],
  ["NUGGETS", "chicken-nuggets"],
  ["FRENCH FRIES", "french-fries"],
  ["CHICKEN WINGS", "chicken-wings"],
  ["CLASSIC HOT DOG", "classic-hot-dog"],
  ["DANISH HOT DOG", "danish-hot-dog"],
  ["BBQ & BACON HOT DOG", "bbq-bacon-dog"],
  ["BBQ BACON HOT DOG", "bbq-bacon-dog"],
  ["CHEESE & BACON HOT DOG", "cheese-bacon-dog"],
  ["CHEESE BACON HOT DOG", "cheese-bacon-dog"],
  ["JALAPENO & CHEESE HOT DOG", "jalapeno-cheese-dog"],
  ["JALAPENO CHEESE HOT DOG", "jalapeno-cheese-dog"],
  ["CHEESE STEAKE DOG", "cheese-steak-dog"],
  ["CHEESE STEAK DOG", "cheese-steak-dog"],
  ["GRILLED CHICKEN PITA", "grilled-chicken-pita"],
  ["GRILLED PORK PITA", "grilled-pork-pita"],
  ["BEEF BURGER PITA", "beef-burger-pita"],
  ["GRILLED CHICKEN", "grilled-chicken-pita"],
  ["GRILLED PORK", "grilled-pork-pita"],
  ["ГРИЛЬД ЧИКЕН", "grilled-chicken-pita"],
  ["ГРИЛЬД ПОРК", "grilled-pork-pita"],
  ["ГРИЛЬД ЧИКЕН ПИТА", "grilled-chicken-pita"],
  ["ГРИЛЬД ПОРК ПИТА", "grilled-pork-pita"],
  ["КУРИЦА ГРИЛЬ ПИТА", "grilled-chicken-pita"],
  ["СВИНИНА ГРИЛЬ ПИТА", "grilled-pork-pita"],
  ["БИФ БУРГЕР ПИТА", "beef-burger-pita"],
  ["БУРГЕР ПИТА", "beef-burger-pita"],
  ["GRILLED CHICKEN BOX", "grilled-chicken-box"],
  ["GRILLED PORK BOX", "grilled-pork-box"],
  ["PORK SAUSAGE BOX", "pork-sausage-box"],
  ["BEEF BURGER", "beef-burger"],
  ["CHEESEBURGER", "cheeseburger"],
  ["SIGNATURE BURGER", "signature-burger"],
  ["DANISH HOT DOG COMBO", "danish-hot-dog-combo"],
  ["CHEESE&BACON HOT DOG COMBO", "cheese-bacon-dog-combo"],
  ["CHEESE & BACON HOT DOG COMBO", "cheese-bacon-dog-combo"],
  ["CHEESE BACON HOT DOG COMBO", "cheese-bacon-dog-combo"],
  ["CHEESE STEAK COMBO", "cheese-steak-combo"],
  ["CHICKEN PITA COMBO", "pita-combo"],
  ["PORK PITA COMBO", "pita-combo"],
  ["PITA COMBO", "pita-combo"],
  ["BURGER COMBO", "burger-combo"],
  ["CHEESEBURGER COMBO", "cheeseburger-combo"],
  ["CHEESE BURGER COMBO", "cheeseburger-combo"],
];

const FOOD_ALIAS_TO_LOCAL_ID = new Map<string, string>();

function registerFoodAlias(alias: string, localId: string) {
  const key = normalizePosterLookupKey(alias);
  if (key) FOOD_ALIAS_TO_LOCAL_ID.set(key, localId);
}

for (const [alias, id] of BAR_POSTER_ALIASES) {
  registerLocalItemAliases(id, [alias]);
}
for (const item of FOOD_MENU_CATALOG) {
  registerFoodAlias(item.id, item.id);
  registerFoodAlias(item.id.replace(/-/g, " "), item.id);
  registerFoodAlias(item.name, item.id);
}
for (const [alias, id] of FOOD_POSTER_ALIASES) {
  registerFoodAlias(alias, id);
}

function lookupLocalId(posterName: string): string | null {
  const key = normalizePosterLookupKey(posterName);
  if (!key) return null;

  const exact = POSTER_ALIAS_TO_LOCAL_ID.get(key);
  if (exact) return exact;

  let bestId: string | null = null;
  let bestLen = 0;
  for (const [alias, id] of POSTER_ALIAS_TO_LOCAL_ID) {
    if (alias.length < 5) continue;
    if (!key.includes(alias) && !alias.includes(key)) continue;
    if (alias.length > bestLen) {
      bestLen = alias.length;
      bestId = id;
    }
  }
  return bestId;
}

export function isExcludedPosterProduct(categoryName: string, productName: string): boolean {
  const haystack = `${categoryName} ${productName}`.toLowerCase();
  if (/кальян|hookah|shisha/i.test(haystack)) return true;
  return false;
}

/** Ингредиенты (*VP) и служебные позиции (*TABLEWARE) — не продаются сами по себе. */
export function isNonSellablePosterCategory(categoryName: string): boolean {
  const category = categoryName.trim().toUpperCase();
  return category === "*VP" || category === "*TABLEWARE";
}

export function matchLocalBarItem(posterName: string): MenuItem | null {
  const localId = lookupLocalId(posterName);
  if (!localId) return null;
  return BAR_BY_ID.get(localId) ?? null;
}

function isHiddenFoodPosterProduct(posterName: string, categoryName: string): boolean {
  const category = categoryName.trim().toUpperCase();
  if (category === "BREAKFAST") return true;
  return /breakfast/i.test(posterName);
}

export function matchLocalFoodItem(
  posterName: string,
  categoryName = "",
): LocalFoodCatalogItem | null {
  if (isHiddenFoodPosterProduct(posterName, categoryName)) return null;

  const key = normalizePosterLookupKey(posterName);
  if (!key) return null;
  const localId = FOOD_ALIAS_TO_LOCAL_ID.get(key);
  if (!localId) return null;
  return FOOD_BY_ID.get(localId) ?? null;
}

export function getLocalBarCatalogOrder(): string[] {
  return LOCAL_BAR_ITEMS.map((item) => item.id);
}

export function getLocalFoodCatalogOrder(): string[] {
  return FOOD_MENU_CATALOG.map((item) => item.id);
}

export function getLocalBarCatalog(): MenuItem[] {
  return LOCAL_BAR_ITEMS;
}

export function getLocalFoodCatalog(): LocalFoodCatalogItem[] {
  return FOOD_MENU_CATALOG;
}
