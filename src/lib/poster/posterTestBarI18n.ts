import type { AppLang } from "@/lib/i18n";
import { isPosterTestPath } from "@/lib/posterTestRoutes";
import { POSTER_TEST_INFUSION_NAMES } from "./posterTestBarCatalog";

/** EN/VN titles for poster-test infusions whose Russian names were shortened. */
const POSTER_TEST_SHORT_TITLES: Record<string, { en: string; vn: string }> = {
  "raspberry-rose": { en: "Raspberry", vn: "Mâm xôi" },
  "strawberry-cream": { en: "Strawberry", vn: "Dâu tây" },
};

const POSTER_TEST_TASTE: Record<string, { ru: string; en: string; vn: string }> = {
  "raspberry-rose": { ru: "малина", en: "Raspberry", vn: "Mâm xôi" },
  "strawberry-cream": { ru: "клубника", en: "Strawberry", vn: "Dâu tây" },
};

const POSTER_TEST_DESCRIPTION: Record<string, { ru: string; en: string; vn: string }> = {
  "raspberry-rose": {
    ru: "Чистая малина — ягодный шот.",
    en: "Pure raspberry in a short berry shot.",
    vn: "Mâm xôi nguyên chất — shot quả mọng.",
  },
  "strawberry-cream": {
    ru: "Чистая клубника — ягодный шот.",
    en: "Pure strawberry in a short berry shot.",
    vn: "Dâu tây nguyên chất — shot quả mọng.",
  },
};

/** Poster-test bar titles. Brands stay as brands; dish names follow the selected language. */
const POSTER_TEST_BAR_TITLES: Record<string, { ru: string; en: string; vn: string }> = {
  "pornstar-martini": { ru: "Порнстар Мартини", en: "Pornstar Martini", vn: "Pornstar Martini" },
  daiquiri: { ru: "Дайкири", en: "Daiquiri", vn: "Daiquiri" },
  margarita: { ru: "Маргарита", en: "Margarita", vn: "Margarita" },
  gimlet: { ru: "Джимлет", en: "Gimlet", vn: "Gimlet" },
  aperol: { ru: "Апероль Шприц", en: "Aperol Spritz", vn: "Aperol Spritz" },
  "campari-spritz": { ru: "Кампари Шприц", en: "Campari Spritz", vn: "Campari Spritz" },
  negroni: { ru: "Негрони", en: "Negroni", vn: "Negroni" },
  boulevardier: { ru: "Бульвардье", en: "Boulevardier", vn: "Boulevardier" },
  "white-russian": { ru: "Белый Русский", en: "White Russian", vn: "White Russian" },
  "new-york-sour": { ru: "Нью-Йорк Сауэр", en: "New York Sour", vn: "New York Sour" },
  "whisky-cola": { ru: "Виски Кола", en: "Whisky & Cola", vn: "Whisky và Coca-Cola" },
  "long-island": { ru: "Лонг Айленд Айс Ти", en: "Long Island Iced Tea", vn: "Long Island Iced Tea" },
  "gin-tonic": { ru: "Джин-тоник", en: "Gin & Tonic", vn: "Gin tonic" },
  mojito: { ru: "Мохито", en: "Mojito", vn: "Mojito" },
  paloma: { ru: "Палома", en: "Paloma", vn: "Paloma" },
  "beer-light": { ru: "Светлое пиво Sapporo", en: "Sapporo light lager", vn: "Bia Sapporo sáng" },
  "beer-dark": { ru: "Тёмное пиво Sapporo", en: "Sapporo dark lager", vn: "Bia Sapporo đen" },
  "toucan-pink-guava": { ru: "Toucan Pink Guava", en: "Toucan Pink Guava", vn: "Toucan Pink Guava" },
  "toucan-golden-pilsner": { ru: "Toucan Golden Pilsner", en: "Toucan Golden Pilsner", vn: "Toucan Golden Pilsner" },
  "toucan-wheat": { ru: "Toucan Wheat", en: "Toucan Wheat", vn: "Toucan Wheat" },
  "pineapple-ginger-honey": { ru: "Ананас · Имбирь · Мёд", en: "Pineapple · Ginger · Honey", vn: "Dứa · Gừng · Mật ong" },
  limoncello: { ru: "Лимончелло", en: "Limoncello", vn: "Limoncello" },
  "pineapple-vanilla": { ru: "Ананас · Ваниль", en: "Pineapple · Vanilla", vn: "Dứa · Vani" },
  "orange-cinnamon": { ru: "Апельсин · Корица", en: "Orange · Cinnamon", vn: "Cam · Quế" },
  "grapefruit-rosemary": { ru: "Грейпфрут · Розмарин", en: "Grapefruit · Rosemary", vn: "Bưởi · Hương thảo" },
  cranberry: { ru: "Клюква", en: "Cranberry", vn: "Nam việt quất" },
  "coffee-chocolate": { ru: "Кофе · Шоколад", en: "Coffee · Chocolate", vn: "Cà phê · Sô cô la" },
  "raspberry-rose": { ru: "Малина", en: "Raspberry", vn: "Mâm xôi" },
  "mango-passionfruit": { ru: "Манго · Маракуйя", en: "Mango · Passion fruit", vn: "Xoài · Chanh dây" },
  passionfruit: { ru: "Маракуйя", en: "Passion fruit", vn: "Chanh dây" },
  "apple-strudel": { ru: "Яблочный штрудель", en: "Apple strudel", vn: "Bánh táo strudel" },
  blueberry: { ru: "Черника", en: "Blueberry", vn: "Việt quất" },
  "cherry-chocolate": { ru: "Вишня · Шоколад", en: "Cherry · Chocolate", vn: "Anh đào · Sô cô la" },
  "strawberry-cream": { ru: "Клубника", en: "Strawberry", vn: "Dâu tây" },
  applekivi: { ru: "Яблоко · Киви", en: "Apple · Kiwi", vn: "Táo · Kiwi" },
  dragonfrukt: { ru: "Драгонфрут", en: "Dragon fruit", vn: "Thanh long" },
  lichi: { ru: "Личи", en: "Lychee", vn: "Vải" },
  "passion-cabernet-sauvignon": {
    ru: "Вино · Passion Wine of Chile · Каберне Совиньон",
    en: "Wine · Passion Wine of Chile · Cabernet Sauvignon",
    vn: "Rượu vang · Passion Wine of Chile · Cabernet Sauvignon",
  },
  "passion-sweet-wine": {
    ru: "Вино · Passion Wine of Chile · Сладкое вино",
    en: "Wine · Passion Wine of Chile · Sweet Wine",
    vn: "Rượu vang · Passion Wine of Chile · Rượu ngọt",
  },
  "passion-classic-red-wine": {
    ru: "Вино · Passion Wine of Chile · Классическое красное",
    en: "Wine · Passion Wine of Chile · Classic Red Wine",
    vn: "Rượu vang · Passion Wine of Chile · Vang đỏ cổ điển",
  },
  "passion-white-wine-sauvignon-blanc": {
    ru: "Вино · Passion Wine of Chile · Совиньон Блан",
    en: "Wine · Passion Wine of Chile · Sauvignon Blanc",
    vn: "Rượu vang · Passion Wine of Chile · Sauvignon Blanc",
  },
  "chateau-dalat-sparkling-white": {
    ru: "Игристое белое Chateau Dalat",
    en: "Chateau Dalat sparkling white",
    vn: "Vang nổ trắng Chateau Dalat",
  },
  b52: { ru: "Б-52", en: "B-52", vn: "B-52" },
  kahlua: { ru: "Кофейный ликёр Kahlúa", en: "Kahlúa", vn: "Rượu mùi cà phê Kahlúa" },
  "sambuca-vaccari": { ru: "Самбука Vaccari", en: "Sambuca Vaccari", vn: "Sambuca Vaccari" },
  "rhum-chauvet": { ru: "Ром Rhum Chauvet", en: "Rhum Chauvet", vn: "Rhum Chauvet" },
  "bacardi-rum": { ru: "Ром Bacardi", en: "Bacardi rum", vn: "Rum Bacardi" },
  jameson: { ru: "Виски Jameson", en: "Jameson whisky", vn: "Whisky Jameson" },
  "absolut-vodka": { ru: "Водка Absolut", en: "Absolut Vodka", vn: "Vodka Absolut" },
  baileys: { ru: "Ликёр Baileys", en: "Baileys", vn: "Rượu kem Baileys" },
  "jose-cuervo-tequila": { ru: "Текила Jose Cuervo", en: "Jose Cuervo tequila", vn: "Tequila Jose Cuervo" },
  "olmeca-blanco-tequila": { ru: "Текила Olmeca Blanco", en: "Olmeca Blanco tequila", vn: "Tequila Olmeca Blanco" },
  "olmeca-gold-tequila": { ru: "Текила Olmeca Gold", en: "Olmeca Gold tequila", vn: "Tequila Olmeca Gold" },
  jagermeister: { ru: "Ликёр Jägermeister", en: "Jägermeister", vn: "Jägermeister" },
  "bombay-sapphire-gin": { ru: "Джин Bombay Sapphire", en: "Bombay Sapphire gin", vn: "Gin Bombay Sapphire" },
  "gordons-gin": { ru: "Джин Gordon's", en: "Gordon's gin", vn: "Gin Gordon's" },
  "gin-harpoon": { ru: "Джин Harpoon", en: "Harpoon gin", vn: "Gin Harpoon" },
  "hennessy-vs": { ru: "Коньяк Hennessy VS", en: "Hennessy VS", vn: "Cognac Hennessy VS" },
  "jim-beam-apple": { ru: "Яблочный виски Jim Beam Apple", en: "Jim Beam Apple", vn: "Jim Beam Apple" },
  "jim-beam": { ru: "Виски Jim Beam", en: "Jim Beam", vn: "Jim Beam" },
  "jack-daniels": { ru: "Виски Jack Daniel's", en: "Jack Daniel's", vn: "Jack Daniel's" },
  "lemonade-melon-papaya": { ru: "Лимонад Дыня · Папайя", en: "Lemonade · Melon · Papaya", vn: "Nước chanh · Dưa lưới · Đu đủ" },
  "lemonade-blueberry": { ru: "Лимонад Черника", en: "Lemonade · Blueberry", vn: "Nước chanh · Việt quất" },
  "lemonade-mango-passionfruit": {
    ru: "Лимонад Манго · Маракуйя",
    en: "Lemonade · Mango · Passion fruit",
    vn: "Nước chanh · Xoài · Chanh dây",
  },
  "lemonade-passionfruit-mint": {
    ru: "Лимонад Маракуйя · Мята",
    en: "Lemonade · Passion fruit · Mint",
    vn: "Nước chanh · Chanh dây · Bạc hà",
  },
  "coca-cola-can": { ru: "Coca-Cola", en: "Coca-Cola", vn: "Coca-Cola" },
  "coca-cola-zero": { ru: "Coca-Cola Zero", en: "Coca-Cola Zero", vn: "Coca-Cola Zero" },
  "sprite-can": { ru: "Sprite", en: "Sprite", vn: "Sprite" },
  "fanta-can": { ru: "Fanta", en: "Fanta", vn: "Fanta" },
  "mirinda-can": { ru: "Mirinda", en: "Mirinda", vn: "Mirinda" },
  "schweppes-red": { ru: "Schweppes имбирный эль", en: "Schweppes Dry Ginger Ale", vn: "Schweppes soda gừng" },
  "schweppes-tonic-yellow": { ru: "Тоник Schweppes", en: "Schweppes Indian Tonic", vn: "Tonic Schweppes" },
  "schweppes-soda-grey": { ru: "Содовая Schweppes", en: "Schweppes Soda Water", vn: "Soda Schweppes" },
  "water-350": { ru: "Вода", en: "Water", vn: "Nước suối" },
  pistachios: { ru: "Фисташки", en: "Pistachios", vn: "Hạt dẻ cười" },
  peanuts: { ru: "Арахис", en: "Peanuts", vn: "Đậu phộng" },
};

function isPosterTestUi(): boolean {
  return typeof window !== "undefined" && isPosterTestPath(window.location.pathname);
}

function isPosterTestShortInfusion(item: { id: string; name: string }): boolean {
  const shortRu = POSTER_TEST_INFUSION_NAMES[item.id];
  return Boolean(shortRu && item.name === shortRu);
}

export function posterTestBarDisplayName(
  item: { id: string; name: string },
  lang: AppLang,
): string | null {
  if (isPosterTestUi()) {
    const titles = POSTER_TEST_BAR_TITLES[item.id];
    if (titles) return titles[lang] ?? titles.ru;
  }
  if (!isPosterTestShortInfusion(item)) return null;
  const shortRu = POSTER_TEST_INFUSION_NAMES[item.id];
  if (lang === "en") return POSTER_TEST_SHORT_TITLES[item.id]?.en ?? shortRu;
  if (lang === "vn") return POSTER_TEST_SHORT_TITLES[item.id]?.vn ?? shortRu;
  return shortRu;
}

export function posterTestBarDisplayTaste(
  item: { id: string; name: string },
  lang: AppLang,
): string | null {
  if (!isPosterTestShortInfusion(item)) return null;
  const taste = POSTER_TEST_TASTE[item.id];
  if (!taste) return null;
  if (lang === "en") return taste.en;
  if (lang === "vn") return taste.vn;
  return taste.ru;
}

export function posterTestBarDisplayDescription(
  item: { id: string; name: string },
  lang: AppLang,
): string | null {
  if (!isPosterTestShortInfusion(item)) return null;
  const description = POSTER_TEST_DESCRIPTION[item.id];
  if (!description) return null;
  if (lang === "en") return description.en;
  if (lang === "vn") return description.vn;
  return description.ru;
}
