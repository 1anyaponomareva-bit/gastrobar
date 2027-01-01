"use client";

import { useEffect, useState } from "react";
import { POSTER_TEST_BAR_ITEMS } from "@/lib/poster/posterTestBarCatalog";
import { posterTestBarDisplayName } from "@/lib/poster/posterTestBarI18n";
import {
  isLuckyWheelPrizeDrink,
  luckyWheelPrizeDrinkRuleKey,
  type LuckyWheelPrizeDrink,
} from "@/lib/poster-test-auth/luckyWheelPrizeDrinks";
import { useTranslation } from "@/lib/useTranslation";
import { translate, type AppLang } from "@/lib/i18n";

type MenuResponse = {
  success?: boolean;
  items?: Array<LuckyWheelPrizeDrink & { name: string }>;
};

export function PosterTestLuckyWheelPrizeNote({
  prizeKind,
  showRule = true,
  forceLang,
}: {
  prizeKind: string | null | undefined;
  showRule?: boolean;
  forceLang?: AppLang;
}) {
  const translation = useTranslation();
  const lang = forceLang ?? translation.lang;
  const t = forceLang ? (key: string) => translate(forceLang, key) : translation.t;
  const ruleKey = luckyWheelPrizeDrinkRuleKey(prizeKind);
  const [names, setNames] = useState<string[]>([]);

  useEffect(() => {
    if (!ruleKey) {
      setNames([]);
      return;
    }
    const namesFrom = (items: Array<LuckyWheelPrizeDrink & { name: string }>) =>
      items
        .filter((item) => isLuckyWheelPrizeDrink(prizeKind, item))
        .map((item) => posterTestBarDisplayName(item, lang) ?? item.name);

    let cancelled = false;
    void fetch("/api/poster-test/menu?venue=bar", { cache: "no-store" })
      .then((response) => response.json() as Promise<MenuResponse>)
      .then((data) => {
        if (cancelled) return;
        if (data.success && Array.isArray(data.items) && data.items.length > 0) {
          setNames(namesFrom(data.items));
          return;
        }
        setNames(namesFrom(POSTER_TEST_BAR_ITEMS));
      })
      .catch(() => {
        if (!cancelled) setNames(namesFrom(POSTER_TEST_BAR_ITEMS));
      });
    return () => {
      cancelled = true;
    };
  }, [lang, prizeKind, ruleKey]);

  if (!ruleKey) return null;

  return (
    <div className="space-y-1 text-sm text-white/75">
      {showRule ? <p>{t(ruleKey)}</p> : null}
      {names.length > 0 ? (
        <p>
          {t("lucky_wheel_prize_allowed")}: {names.join(", ")}
        </p>
      ) : null}
    </div>
  );
}
