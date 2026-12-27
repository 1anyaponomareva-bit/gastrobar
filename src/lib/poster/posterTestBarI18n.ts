import type { AppLang } from "@/lib/i18n";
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

function isPosterTestShortInfusion(item: { id: string; name: string }): boolean {
  const shortRu = POSTER_TEST_INFUSION_NAMES[item.id];
  return Boolean(shortRu && item.name === shortRu);
}

export function posterTestBarDisplayName(
  item: { id: string; name: string },
  lang: AppLang,
): string | null {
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
