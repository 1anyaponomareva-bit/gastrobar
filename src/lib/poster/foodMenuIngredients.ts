import type { AppLang } from "@/lib/i18n";
import { foodMenuImage } from "./foodMenuImage";

export type FoodMenuIngredientPicture = {
  id: string;
  image: string;
  labels: Record<AppLang, string>;
};

const INGREDIENTS = {
  "beef-patty": {
    file: "poster/ingredients/beef-patty.png",
    labels: { ru: "Котлета", en: "Beef patty", vn: "Chả bò" },
  },
  tomato: {
    file: "poster/ingredients/tomato.png",
    labels: { ru: "Помидор", en: "Tomato", vn: "Cà chua" },
  },
  lettuce: {
    file: "poster/ingredients/lettuce.png",
    labels: { ru: "Салат", en: "Lettuce", vn: "Xà lách" },
  },
  pickle: {
    file: "poster/ingredients/pickle.png",
    labels: { ru: "Огурец", en: "Pickle", vn: "Dưa chuột muối" },
  },
  onion: {
    file: "poster/ingredients/onion.png",
    labels: { ru: "Лук", en: "Onion", vn: "Hành" },
  },
  "burger-sauce": {
    file: "poster/ingredients/burger-sauce.png",
    labels: { ru: "Бургерный соус", en: "Burger sauce", vn: "Sốt burger" },
  },
  cheese: {
    file: "poster/ingredients/cheese.png",
    labels: { ru: "Сыр", en: "Cheese", vn: "Phô mai" },
  },
  bacon: {
    file: "poster/ingredients/bacon.png",
    labels: { ru: "Бекон", en: "Bacon", vn: "Thịt xông khói" },
  },
  jalapeno: {
    file: "poster/ingredients/jalapeno.png",
    labels: { ru: "Халапеньо", en: "Jalapeño", vn: "Ớt jalapeño" },
  },
  salami: {
    file: "poster/ingredients/salami.png",
    labels: { ru: "Салями", en: "Salami", vn: "Salami" },
  },
  peppers: {
    file: "poster/ingredients/peppers.png",
    labels: { ru: "Перец", en: "Peppers", vn: "Ớt chuông" },
  },
  ketchup: {
    file: "poster/sauce-ketchup.jpg",
    labels: { ru: "Кетчуп", en: "Ketchup", vn: "Sốt cà chua" },
  },
  mayonnaise: {
    file: "poster/sauce-mayonnaise.jpg",
    labels: { ru: "Майонез", en: "Mayonnaise", vn: "Sốt mayonnaise" },
  },
  "cheese-sauce": {
    file: "poster/sauce-cheese.jpg",
    labels: { ru: "Сырный соус", en: "Cheese sauce", vn: "Sốt phô mai" },
  },
  bbq: {
    file: "poster/sauce-bbq.jpg",
    labels: { ru: "Барбекю", en: "BBQ", vn: "Sốt BBQ" },
  },
} as const;

type IngredientId = keyof typeof INGREDIENTS;

/** Owner Review-v46 cards that show ingredient pictures, mapped to poster-test dishes. */
const ITEM_INGREDIENTS: Record<string, IngredientId[]> = {
  "beef-burger": ["beef-patty", "tomato", "lettuce", "pickle", "onion", "burger-sauce"],
  cheeseburger: ["beef-patty", "cheese", "pickle", "onion", "burger-sauce"],
  "signature-burger": ["beef-patty", "cheese", "bacon", "pickle", "onion", "burger-sauce"],
  "danish-hot-dog": ["pickle", "ketchup", "cheese-sauce", "mayonnaise"],
  "bbq-bacon-dog": ["bacon", "pickle", "bbq", "cheese-sauce"],
  "cheese-bacon-dog": ["cheese", "bacon", "pickle", "ketchup", "cheese-sauce"],
  "jalapeno-cheese-dog": ["jalapeno", "cheese", "ketchup", "cheese-sauce"],
  "cheese-steak-dog": ["salami", "cheese", "peppers", "onion"],
};

export function foodMenuIngredientPictures(itemId: string): FoodMenuIngredientPicture[] {
  const ids = ITEM_INGREDIENTS[itemId];
  if (!ids) return [];
  return ids.map((id) => {
    const ingredient = INGREDIENTS[id];
    return {
      id,
      image: foodMenuImage(ingredient.file),
      labels: ingredient.labels,
    };
  });
}
