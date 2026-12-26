/**
 * Сервис бонусов: создание, хранение, погашение, восстановление после reload.
 * Источник истины: localStorage "activeBonus" + проверка expiresAt / redeemed.
 */

import type { BarCategoryId } from "@/components/CategoryTabs";
import {
  bonusDisplayDescription,
  bonusDisplayTitle,
  type BonusTypeKey,
} from "@/lib/bonusCopy";

export type BonusType =
  | "beer"
  | "free_shot"
  | "second_half"
  | "snack_free"
  | "snack_squid"
  | "snack_peanuts"
  | "two_for_one"
  | "discount_5"
  | "discount_cocktail_10"
  | "discount_cocktail_15"
  | "discount_beer_10"
  | "discount_cocktail_20"
  | "discount_snack_15"
  | "b52_with_cocktail"
  | "wheel_d50_1"
  | "wheel_d5_bar"
  | "wheel_d50_2"
  | "wheel_beer"
  | "wheel_tincture"
  | "wheel_snack"
  | "wheel_cocktail"
  | "wheel_d50_cocktail"
  | "wheel_d50_tincture"
  | "wheel_jackpot";

export type BonusStatus = "active" | "redeemed" | "expired";

export type Bonus = {
  id: string;
  type: BonusType;
  title: string;
  /** id позиции в меню (MenuItem.id) для перехода "Перейти к позиции" */
  productId: string | null;
  /** Вкладка бара без привязки к позиции (скидки «на всё») */
  navBarCategory?: BarCategoryId | null;
  /** Краткое описание для экрана бармену */
  description?: string;
  createdAt: number;
  expiresAt: number;
  redeemed: boolean;
};

const ACTIVE_BONUS_KEY = "activeBonus";

function resolveActiveBonusKey(storageKey?: string): string {
  return storageKey ?? ACTIVE_BONUS_KEY;
}

const PREFIX: Record<BonusType, string> = {
  beer: "BEER",
  free_shot: "SHOT",
  snack_free: "SNACK",
  snack_squid: "SQUID",
  snack_peanuts: "PEANUT",
  second_half: "COMBO50",
  two_for_one: "COMBO2F1",
  discount_5: "DISC5",
  discount_cocktail_10: "C10",
  discount_cocktail_15: "C15",
  discount_beer_10: "B10",
  discount_cocktail_20: "C20",
  discount_snack_15: "S15",
  b52_with_cocktail: "B52C",
  wheel_d50_1: "W50_1",
  wheel_d5_bar: "W5BAR",
  wheel_d50_2: "W502",
  wheel_beer: "WBEER",
  wheel_tincture: "WTINCT",
  wheel_snack: "WSNACK",
  wheel_cocktail: "WCOCK",
  wheel_d50_cocktail: "W50C",
  wheel_d50_tincture: "W50T",
  wheel_jackpot: "WJACK",
};

const TITLE_BY_TYPE: Record<BonusType, string> = {
  beer: "",
  free_shot: "",
  second_half: "",
  snack_free: "",
  snack_squid: "",
  snack_peanuts: "",
  two_for_one: "",
  discount_5: "",
  discount_cocktail_10: "",
  discount_cocktail_15: "",
  discount_beer_10: "",
  discount_cocktail_20: "",
  discount_snack_15: "",
  b52_with_cocktail: "",
  wheel_d50_1: "",
  wheel_d5_bar: "",
  wheel_d50_2: "",
  wheel_beer: "",
  wheel_tincture: "",
  wheel_snack: "",
  wheel_cocktail: "",
  wheel_d50_cocktail: "",
  wheel_d50_tincture: "",
  wheel_jackpot: "",
};

/** id продукта в меню для перехода к позиции */
const DEFAULT_PRODUCT_ID: Record<BonusType, string> = {
  beer: "beer-light",
  free_shot: "b52",
  second_half: "whisky-sour",
  snack_free: "chicken-jerky",
  snack_squid: "dried-squid",
  snack_peanuts: "peanuts",
  two_for_one: "whisky-sour",
  discount_5: "whisky-sour",
  discount_cocktail_10: "whisky-sour",
  discount_cocktail_15: "whisky-sour",
  discount_beer_10: "beer-light",
  discount_cocktail_20: "whisky-sour",
  discount_snack_15: "chicken-jerky",
  b52_with_cocktail: "b52",
  wheel_d50_1: "",
  wheel_d5_bar: "",
  wheel_d50_2: "",
  wheel_beer: "",
  wheel_tincture: "",
  wheel_snack: "",
  wheel_cocktail: "",
  wheel_d50_cocktail: "",
  wheel_d50_tincture: "",
  wheel_jackpot: "",
};

/** В какой раздел открывать (всё в «Бар») */
export const BONUS_PERIOD: Record<BonusType, "bar"> = {
  beer: "bar",
  free_shot: "bar",
  second_half: "bar",
  snack_free: "bar",
  snack_squid: "bar",
  snack_peanuts: "bar",
  two_for_one: "bar",
  discount_5: "bar",
  discount_cocktail_10: "bar",
  discount_cocktail_15: "bar",
  discount_beer_10: "bar",
  discount_cocktail_20: "bar",
  discount_snack_15: "bar",
  b52_with_cocktail: "bar",
  wheel_d50_1: "bar",
  wheel_d5_bar: "bar",
  wheel_d50_2: "bar",
  wheel_beer: "bar",
  wheel_tincture: "bar",
  wheel_snack: "bar",
  wheel_cocktail: "bar",
  wheel_d50_cocktail: "bar",
  wheel_d50_tincture: "bar",
  wheel_jackpot: "bar",
};

const DESCRIPTION_BY_TYPE: Record<BonusType, string> = {
  beer: "",
  free_shot: "",
  second_half: "",
  snack_free: "",
  snack_squid: "",
  snack_peanuts: "",
  two_for_one: "",
  discount_5: "",
  discount_cocktail_10: "",
  discount_cocktail_15: "",
  discount_beer_10: "",
  discount_cocktail_20: "",
  discount_snack_15: "",
  b52_with_cocktail: "",
  wheel_d50_1: "",
  wheel_d5_bar: "",
  wheel_d50_2: "",
  wheel_beer: "",
  wheel_tincture: "",
  wheel_snack: "",
  wheel_cocktail: "",
  wheel_d50_cocktail: "",
  wheel_d50_tincture: "",
  wheel_jackpot: "",
};

/** Типы бонуса колеса с плашкой по вкладке бара (скидки «Все» + подарки по разделам). */
export const WHEEL_NAV_BANNER_TYPES: readonly BonusType[] = [
  "wheel_d50_1",
  "wheel_d5_bar",
  "wheel_d50_2",
  "wheel_beer",
  "wheel_tincture",
  "wheel_snack",
  "wheel_cocktail",
  "wheel_d50_cocktail",
  "wheel_d50_tincture",
  "wheel_jackpot",
];

export function isWheelNavBannerType(type: BonusType): boolean {
  return (WHEEL_NAV_BANNER_TYPES as readonly string[]).includes(type);
}

/** Бонус на правило/категорию (скидка, 2-й -50%): не показывать «бесплатно» на карточке, показывать инфо-блок в категории */
export function isCategoryBonus(type: BonusType): boolean {
  return [
    "discount_cocktail_10",
    "discount_cocktail_15",
    "discount_beer_10",
    "discount_cocktail_20",
    "discount_snack_15",
    "discount_5",
    "second_half",
    "two_for_one",
    "b52_with_cocktail",
    "wheel_d50_1",
    "wheel_d5_bar",
    "wheel_d50_2",
    "wheel_beer",
    "wheel_tincture",
    "wheel_snack",
    "wheel_cocktail",
    "wheel_d50_cocktail",
    "wheel_d50_tincture",
    "wheel_jackpot",
  ].includes(type);
}

function randomCode(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

export function generateBonusId(type: BonusType): string {
  return `${PREFIX[type]}-${randomCode()}`;
}

/** Бонус истёк по времени */
export function isBonusExpired(bonus: Bonus): boolean {
  return typeof bonus.expiresAt === "number" && Date.now() >= bonus.expiresAt;
}

/** Оставшееся время в формате M:SS (минуты:секунды, без ведущего нуля у минут) */
export function formatRemainingTime(expiresAt: number): string {
  const ms = Math.max(0, expiresAt - Date.now());
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Статус бонуса */
export function getBonusStatus(bonus: Bonus): BonusStatus {
  if (bonus.redeemed) return "redeemed";
  if (isBonusExpired(bonus)) return "expired";
  return "active";
}

// --- Хранилище ---

function readFromStorage(storageKey?: string): Bonus | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(resolveActiveBonusKey(storageKey));
    if (!raw) return null;
    const data = JSON.parse(raw) as Bonus;
    if (!data || typeof data.expiresAt !== "number") return null;
    if (data.productId === undefined && data.type) {
      const d = DEFAULT_PRODUCT_ID[data.type as BonusType];
      data.productId = d && d !== "" ? d : null;
    }
    if (data.type) {
      const t = data.type as BonusType;
      data.title = bonusDisplayTitle(t as BonusTypeKey, data.productId ?? null);
      data.description = bonusDisplayDescription(t as BonusTypeKey, data.productId ?? null);
    }
    return data;
  } catch {
    return null;
  }
}

/** Получить активный бонус (не погашен, не истёк). При истечении — удаляет из localStorage. */
export function getActiveBonus(storageKey?: string): Bonus | null {
  const bonus = readFromStorage(storageKey);
  if (!bonus) return null;
  if (bonus.redeemed) return null;
  if (isBonusExpired(bonus)) {
    removeActiveBonus(storageKey);
    return null;
  }
  return bonus;
}

/** Сохранить бонус в localStorage (ключ activeBonus). */
export function saveActiveBonus(bonus: Bonus, storageKey?: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(resolveActiveBonusKey(storageKey), JSON.stringify(bonus));
  } catch {}
}

/** Удалить бонус из localStorage. */
export function removeActiveBonus(storageKey?: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(resolveActiveBonusKey(storageKey));
  } catch {}
}

/** Текущий сохранённый бонус (для экрана билетика; может быть использован или сгоревший). */
export function getCurrentBonus(storageKey?: string): Bonus | null {
  return readFromStorage(storageKey);
}

/** Описание бонуса (для экрана бармену). */
export function getBonusDescription(type: BonusType, productId?: string | null): string {
  const pid = productId ?? resolveProductId(type, undefined);
  return bonusDisplayDescription(type as BonusTypeKey, pid);
}

function resolveProductId(
  type: BonusType,
  productId: string | null | undefined
): string | null {
  if (productId !== undefined && productId !== null) return productId;
  if (productId === null) return null;
  const d = DEFAULT_PRODUCT_ID[type];
  if (d === undefined || d === "") return null;
  return d;
}

/** Создать и сохранить бонус. `productId: null` — явно без позиции; `navBarCategory` — вкладка бара. */
export function createBonus(
  type: BonusType,
  expiresAt: number,
  productId?: string | null,
  navBarCategory?: BarCategoryId | null,
  activeBonusStorageKey?: string,
): Bonus {
  const pid = resolveProductId(type, productId);
  const bonus: Bonus = {
    id: generateBonusId(type),
    type,
    title: bonusDisplayTitle(type as BonusTypeKey, pid),
    productId: pid,
    navBarCategory: navBarCategory ?? null,
    description: bonusDisplayDescription(type as BonusTypeKey, pid),
    createdAt: Date.now(),
    expiresAt,
    redeemed: false,
  };
  saveActiveBonus(bonus, activeBonusStorageKey);
  return bonus;
}

/** Погасить бонус (бармен). Сохраняет redeemed = true в localStorage. */
export function redeemBonus(id: string, storageKey?: string): void {
  const bonus = readFromStorage(storageKey);
  if (!bonus || bonus.id !== id) return;
  saveActiveBonus({ ...bonus, redeemed: true }, storageKey);
}

/** @deprecated Использовать removeActiveBonus */
export function clearCurrentBonus(): void {
  removeActiveBonus();
}
