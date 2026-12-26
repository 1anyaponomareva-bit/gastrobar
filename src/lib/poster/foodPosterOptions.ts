import type { LocalFoodCatalogItem } from "./foodMenuCatalog";
import type { HotDogSausageOption } from "./hotDogModifiers";
import type { PosterGroupModification, PosterProduct } from "./types";

const HOT_DOG_IDS = new Set([
  "classic-hot-dog",
  "danish-hot-dog",
  "bbq-bacon-dog",
  "cheese-bacon-dog",
  "jalapeno-cheese-dog",
  "cheese-steak-dog",
  "danish-hot-dog-combo",
  "cheese-bacon-dog-combo",
  "cheese-steak-combo",
]);

const MEAT_BOX_IDS = new Set([
  "grilled-chicken-box",
  "grilled-pork-box",
  "pork-sausage-box",
]);

export type FoodPosterOptionFields = {
  hotDogPrefix?: boolean;
  sausageOptions?: HotDogSausageOption[];
  price: number | null;
  priceMin?: number | null;
  priceMax?: number | null;
};

function findGroup(
  product: PosterProduct,
  pattern: RegExp,
): PosterGroupModification | null {
  for (const group of product.group_modifications ?? []) {
    if (group.is_deleted === 1 || group.is_deleted === "1") continue;
    if (pattern.test(group.name ?? "")) return group;
  }
  return null;
}

function modifierAddon(raw: number | string | undefined): number {
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value);
}

function optionFromModifier(
  id: string,
  label: string,
  basePrice: number,
  modification: { dish_modification_id?: number | string; price?: number | string } | undefined,
  fallbackAddon: number,
): HotDogSausageOption {
  const addon = modification ? modifierAddon(modification.price) : fallbackAddon;
  return {
    id,
    label,
    shortLabel: label,
    posterModifierId:
      modification?.dish_modification_id != null
        ? String(modification.dish_modification_id)
        : undefined,
    price: basePrice + addon,
    addon: addon > 0 ? addon : undefined,
  };
}

function findModification(
  group: PosterGroupModification | null,
  pattern: RegExp,
) {
  return group?.modifications?.find((modification) => {
    if (modification.is_deleted === 1 || modification.is_deleted === "1") return false;
    return pattern.test(modification.name ?? "");
  });
}

export function enrichFoodPosterOptions(
  local: LocalFoodCatalogItem,
  product: PosterProduct,
  item: { price: number | null },
): FoodPosterOptionFields {
  const basePrice = local.price ?? item.price ?? 0;

  if (HOT_DOG_IDS.has(local.id)) {
    const group = findGroup(product, /onion/i);
    const options = [
      optionFromModifier(
        "no-onion",
        "Без лука",
        basePrice,
        findModification(group, /no onion/i),
        0,
      ),
      optionFromModifier(
        "crispy-onion",
        "Хрустящий лук",
        basePrice,
        findModification(group, /crispy/i),
        10000,
      ),
      optionFromModifier(
        "onion-spread",
        "Луковый соус",
        basePrice,
        findModification(group, /spread|creamy/i),
        10000,
      ),
    ];
    return {
      hotDogPrefix: false,
      sausageOptions: options,
      price: options[0]?.price ?? basePrice,
      priceMin: undefined,
      priceMax: undefined,
    };
  }

  if (MEAT_BOX_IDS.has(local.id)) {
    const group = findGroup(product, /pita/i);
    const options = [
      optionFromModifier(
        "no-pita",
        "Без питы",
        basePrice,
        findModification(group, /no pita/i),
        0,
      ),
      optionFromModifier(
        "pita",
        "Пита",
        basePrice,
        findModification(group, /^pita$/i),
        20000,
      ),
    ];
    return {
      sausageOptions: options,
      price: options[0]?.price ?? basePrice,
      priceMin: undefined,
      priceMax: undefined,
    };
  }

  return {
    hotDogPrefix: local.category === "hot-dogs" ? false : undefined,
    price: basePrice || item.price,
    priceMin: undefined,
    priceMax: undefined,
  };
}
