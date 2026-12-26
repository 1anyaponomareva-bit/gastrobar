import type { AppLang } from "@/lib/i18n";
import { POSTER_TEST_INFUSION_NAMES } from "./posterTestBarCatalog";

/** EN/VN titles for poster-test infusions whose Russian names were shortened. */
const POSTER_TEST_SHORT_TITLES: Record<string, { en: string; vn: string }> = {
  "raspberry-rose": { en: "Raspberry", vn: "Mâm xôi" },
  "strawberry-cream": { en: "Strawberry", vn: "Dâu tây" },
};

export function posterTestBarDisplayName(
  item: { id: string; name: string },
  lang: AppLang,
): string | null {
  const shortRu = POSTER_TEST_INFUSION_NAMES[item.id];
  if (!shortRu || item.name !== shortRu) return null;
  if (lang === "en") return POSTER_TEST_SHORT_TITLES[item.id]?.en ?? shortRu;
  if (lang === "vn") return POSTER_TEST_SHORT_TITLES[item.id]?.vn ?? shortRu;
  return shortRu;
}
