import { MENU_ITEMS, type MenuItem } from "@/data/menu";

/** Коктейли с постера BAR2+ 20.10 — только для /poster-test. Картинки уже существующих позиций не меняем. */
const POSTER_TEST_COCKTAILS: MenuItem[] = [
  {
    id: "pornstar-martini",
    name: "Порнстар Мартини",
    description: "Водка, маракуйя, лайм, сахар, яичный белок и шот игристого.",
    image: "/menu/cocktail-pornstar-martini.jpg",
    imageList: "/menu/cocktail-pornstar-martini.jpg",
    category: "cocktail",
    price: "160000",
    barSubcategory: "cocktail",
    taste: "маракуйя, лайм, игристое",
    strength: "medium",
  },
  {
    id: "daiquiri",
    name: "Дайкири",
    description: "Ром, лайм и сахар.",
    image: "/menu/cocktail-daiquiri.jpg",
    imageList: "/menu/cocktail-daiquiri.jpg",
    category: "cocktail",
    price: "120000",
    barSubcategory: "cocktail",
    taste: "ром, лайм, сахар",
    strength: "strong",
  },
  {
    id: "margarita",
    name: "Маргарита",
    description: "Текила, Cointreau и лайм.",
    image: "/menu/cocktail-margarita.jpg",
    imageList: "/menu/cocktail-margarita.jpg",
    category: "cocktail",
    price: "150000",
    barSubcategory: "cocktail",
    taste: "текила, куантро, лайм",
    strength: "strong",
  },
  {
    id: "gimlet",
    name: "Джимлет",
    description: "Джин, лайм и сахар.",
    image: "/menu/cocktail-gimlet.jpg",
    imageList: "/menu/cocktail-gimlet.jpg",
    category: "cocktail",
    price: "120000",
    barSubcategory: "cocktail",
    taste: "джин, лайм, сахар",
    strength: "strong",
  },
  {
    id: "aperol",
    name: "Апероль Шприц",
    description: "Апероль, игристое вино и содовая.",
    image: "/menu/cocktail-aperol-spritz-glass.jpg",
    imageList: "/menu/cocktail-aperol-spritz-glass.jpg",
    category: "cocktail",
    price: "180000",
    barSubcategory: "cocktail",
    taste: "апероль, игристое, содовая",
    strength: "weak",
  },
  {
    id: "campari-spritz",
    name: "Кампари Шприц",
    description: "Кампари, игристое вино и содовая.",
    image: "/menu/cocktail-campari-spritz.jpg",
    imageList: "/menu/cocktail-campari-spritz.jpg",
    category: "cocktail",
    price: "180000",
    barSubcategory: "cocktail",
    taste: "кампари, игристое, содовая",
    strength: "weak",
  },
  {
    id: "negroni",
    name: "Негрони",
    description: "Джин, Campari и сладкий вермут.",
    image: "/menu/cocktail-negroni.jpg",
    imageList: "/menu/cocktail-negroni.jpg",
    category: "cocktail",
    price: "150000",
    barSubcategory: "cocktail",
    taste: "джин, кампари, вермут",
    strength: "strong",
  },
  {
    id: "boulevardier",
    name: "Бульвардье",
    description: "Бурбон, Campari и сладкий вермут.",
    image: "/menu/cocktail-boulevardier.jpg",
    imageList: "/menu/cocktail-boulevardier.jpg",
    category: "cocktail",
    price: "180000",
    barSubcategory: "cocktail",
    taste: "бурбон, кампари, вермут",
    strength: "strong",
  },
  {
    id: "white-russian",
    name: "Белый Русский",
    description: "Водка, кофейный ликёр и сливки.",
    image: "/menu/cocktail-white-russian.jpg",
    imageList: "/menu/cocktail-white-russian.jpg",
    category: "cocktail",
    price: "130000",
    barSubcategory: "cocktail",
    taste: "водка, кофейный ликёр, сливки",
    strength: "medium",
  },
  {
    id: "new-york-sour",
    name: "Нью-Йорк Сауэр",
    description: "Бурбон, лайм, сахар, яичный белок и красное вино.",
    image: "/menu/cocktail-new-york-sour.jpg",
    imageList: "/menu/cocktail-new-york-sour.jpg",
    category: "cocktail",
    price: "150000",
    barSubcategory: "cocktail",
    taste: "бурбон, лайм, красное вино",
    strength: "strong",
  },
  {
    id: "whisky-cola",
    name: "Виски Кола",
    description: "Jameson и кола.",
    image: "/menu/poster-test-cocktail-whisky-cola.jpg",
    imageList: "/menu/poster-test-cocktail-whisky-cola.jpg",
    category: "cocktail",
    price: "130000",
    barSubcategory: "cocktail",
    taste: "Jameson, кола",
    strength: "strong",
  },
  {
    id: "long-island",
    name: "Лонг Айленд Айс Ти",
    description: "Водка, джин, ром, текила, Cointreau, кола и лайм.",
    image: "/menu/cocktail-long-island.jpg",
    imageList: "/menu/cocktail-long-island.jpg",
    category: "cocktail",
    price: "180000",
    barSubcategory: "cocktail",
    taste: "водка, джин, ром, текила, куантро, кола, лайм",
  },
  {
    id: "gin-tonic",
    name: "Джин-тоник",
    description: "Джин, тоник и лайм.",
    image: "/menu/cocktail-gin-tonic.jpg",
    imageList: "/menu/cocktail-gin-tonic.jpg",
    category: "cocktail",
    price: "120000",
    barSubcategory: "cocktail",
    taste: "джин, тоник, лайм",
    strength: "medium",
  },
  {
    id: "mojito",
    name: "Мохито",
    description: "Белый ром, лайм, мята, сахар и содовая.",
    image: "/menu/cocktail-mojito.jpg",
    imageList: "/menu/cocktail-mojito.jpg",
    category: "cocktail",
    price: "120000",
    barSubcategory: "cocktail",
    taste: "ром, лайм, мята",
    strength: "medium",
  },
  {
    id: "paloma",
    name: "Палома",
    description: "Текила, грейпфрутовый сок, лайм, сахар, содовая и соляная кромка.",
    image: "/menu/cocktail-paloma.jpg",
    imageList: "/menu/cocktail-paloma.jpg",
    category: "cocktail",
    price: "160000",
    barSubcategory: "cocktail",
    taste: "текила, грейпфрут, соль",
    strength: "medium",
  },
];

const POSTER_TEST_BEERS: MenuItem[] = [
  {
    id: "toucan-pink-guava",
    name: "Toucan Pink Guava",
    description: "Бутылочное пшеничное пиво с гуавой.",
    image: "/menu/beer-toucan-pink-guava.jpg",
    imageList: "/menu/beer-toucan-pink-guava.jpg",
    category: "cocktail",
    price: "80000",
    barSubcategory: "beer",
    taste: "гуава, пшеничное",
    strength: "weak",
  },
  {
    id: "toucan-golden-pilsner",
    name: "Toucan Golden Pilsner",
    description: "Бутылочный золотой пилснер.",
    image: "/menu/beer-toucan-golden-pilsner.jpg",
    imageList: "/menu/beer-toucan-golden-pilsner.jpg",
    category: "cocktail",
    price: "80000",
    barSubcategory: "beer",
    taste: "пилснер, солод",
    strength: "weak",
  },
  {
    id: "toucan-wheat",
    name: "Toucan Wheat",
    description: "Бутылочное пшеничное пиво.",
    image: "/menu/beer-toucan-wheat.jpg",
    imageList: "/menu/beer-toucan-wheat.jpg",
    category: "cocktail",
    price: "80000",
    barSubcategory: "beer",
    taste: "пшеничное",
    strength: "weak",
  },
];

/** Настойки с постера: карточки не меняем, только цена 60.000. */
export const POSTER_TEST_INFUSION_PRICE_IDS = new Set([
  "limoncello",
  "passionfruit",
  "raspberry-rose",
  "blueberry",
  "strawberry-cream",
  "pineapple-vanilla",
]);

/** Короткие имена настоек только для /poster-test. Публичное /bar оставляет полные названия. */
export const POSTER_TEST_INFUSION_NAMES: Record<string, string> = {
  "raspberry-rose": "Малина",
  "strawberry-cream": "Клубника",
};

/** Фото и вкус настоек без сливок/розы — только /poster-test. */
const POSTER_TEST_INFUSION_LOOK: Record<
  string,
  Pick<MenuItem, "image" | "imageList" | "taste" | "description">
> = {
  "raspberry-rose": {
    image: "/menu/poster-test-infusion-raspberry.png",
    imageList: "/menu/poster-test-infusion-raspberry.png",
    taste: "малина",
    description: "Чистая малина — ягодный шот.",
  },
  "strawberry-cream": {
    image: "/menu/poster-test-infusion-strawberry.png",
    imageList: "/menu/poster-test-infusion-strawberry.png",
    taste: "клубника",
    description: "Чистая клубника — ягодный шот.",
  },
};

const POSTER_TEST_PRICE_OVERRIDE_IDS = new Set([
  ...POSTER_TEST_COCKTAILS.map((item) => item.id),
  ...POSTER_TEST_BEERS.map((item) => item.id),
  "beer-light",
  "beer-dark",
  ...POSTER_TEST_INFUSION_PRICE_IDS,
]);

/** Poster-test Sapporo photos use a pure black background. */
const POSTER_TEST_BEER_IMAGES: Record<string, Pick<MenuItem, "image" | "imageList">> = {
  "beer-light": {
    image: "/menu/poster-test-sapporo-lager.png",
    imageList: "/menu/poster-test-sapporo-lager-list.png",
  },
  "beer-dark": {
    image: "/menu/poster-test-sapporo-black.png",
    imageList: "/menu/poster-test-sapporo-black-list.png",
  },
};

function withPosterPrice(item: MenuItem): MenuItem {
  const beerImages = POSTER_TEST_BEER_IMAGES[item.id];
  const withBeerImages = beerImages ? { ...item, ...beerImages } : item;
  const posterName = POSTER_TEST_INFUSION_NAMES[withBeerImages.id];
  const named = posterName ? { ...withBeerImages, name: posterName } : withBeerImages;
  const look = POSTER_TEST_INFUSION_LOOK[named.id];
  const styled = look ? { ...named, ...look } : named;
  if (POSTER_TEST_INFUSION_PRICE_IDS.has(styled.id)) {
    return { ...styled, price: "60000" };
  }
  return styled;
}

/** All: cocktails, beer, infusions, wine, spirits, soft drinks. */
const POSTER_TEST_ALL_ORDER = ["cocktail", "beer", "tincture", "wine", "spirits", "soft"] as const;

function posterTestAllRank(item: MenuItem): number {
  const key = item.barSubcategory;
  const index = key ? POSTER_TEST_ALL_ORDER.indexOf(key) : -1;
  return index === -1 ? POSTER_TEST_ALL_ORDER.length : index;
}

function buildPosterTestBarItems(): MenuItem[] {
  const rest: MenuItem[] = [];
  for (const item of MENU_ITEMS) {
    if (item.category === "hookah") continue;
    if (item.barSubcategory === "cocktail") continue;
    rest.push(withPosterPrice(item));
    if (item.id === "beer-dark") {
      rest.push(...POSTER_TEST_BEERS);
    }
  }
  rest.sort((a, b) => posterTestAllRank(a) - posterTestAllRank(b));
  return [...POSTER_TEST_COCKTAILS, ...rest];
}

export const POSTER_TEST_BAR_ITEMS: MenuItem[] = buildPosterTestBarItems();

export function shouldUsePosterTestCatalogPrice(item: MenuItem): boolean {
  return POSTER_TEST_PRICE_OVERRIDE_IDS.has(item.id);
}
