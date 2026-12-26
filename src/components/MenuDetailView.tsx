"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname } from "next/navigation";
import type { MenuItem } from "@/data/menu";
import { TINCTURE_RIM_FOCUS_IDS } from "@/data/menu";
import { hookahDescriptionForCard } from "@/lib/hookahDescriptionTrim";
import { strengthLabelKey } from "@/lib/menuStrengthLabel";
import { menuItemDisplayDescription, menuItemDisplayName, menuItemDisplayTaste } from "@/lib/menuItemI18n";
import { useTranslation } from "@/lib/useTranslation";
import { getAssetUrl } from "@/lib/appVersion";
import { isPosterTestPath } from "@/lib/posterTestRoutes";
import { SmartImage } from "@/components/SmartImage";

function formatVnd(price: string): string {
  const vnd = Number(price) || 0;
  if (vnd >= 1000) {
    const k = Math.round(vnd / 1000);
    return `${k.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}.000`;
  }
  return vnd.toString();
}

const SWIPE_THRESHOLD = 60;

export function MenuDetailView({
  items,
  initialIndex,
  onClose,
  renderDetailCartAction,
}: {
  items: MenuItem[];
  initialIndex: number;
  onClose: () => void;
  renderDetailCartAction?: (item: MenuItem) => ReactNode;
}) {
  const { t, lang } = useTranslation();
  const pathname = usePathname() ?? "";
  const isPosterTest = isPosterTestPath(pathname);
  const [currentIndex, setCurrentIndex] = useState(
    Math.max(0, Math.min(initialIndex, items.length - 1))
  );
  const [dragY, setDragY] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [slideDirection, setSlideDirection] = useState(0); // 1 = вверх/след, -1 = вниз/пред
  const startY = useRef(0);

  const item = items[currentIndex];
  const strengthKey = item ? strengthLabelKey(item) : null;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < items.length - 1;

  const runClose = useCallback(() => {
    if (isExiting) return;
    setIsExiting(true);
  }, [isExiting]);

  const handleCloseComplete = useCallback(() => {
    onClose();
  }, [onClose]);

  const goPrev = useCallback(() => {
    if (hasPrev) {
      setSlideDirection(-1);
      setCurrentIndex((i) => i - 1);
    } else runClose();
  }, [hasPrev, runClose]);

  const goNext = useCallback(() => {
    if (hasNext) {
      setSlideDirection(1);
      setCurrentIndex((i) => i + 1);
    }
  }, [hasNext]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startY.current = e.touches[0].clientY;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    const y = e.touches[0].clientY;
    setDragY(y - startY.current);
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (dragY > SWIPE_THRESHOLD) {
      goPrev();
    } else if (dragY < -SWIPE_THRESHOLD) {
      goNext();
    }
    setDragY(0);
  }, [dragY, goPrev, goNext]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") runClose();
      if (e.key === "ArrowDown") goPrev();
      if (e.key === "ArrowUp") goNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [runClose, goPrev, goNext]);

  if (!item) return null;

  const displayName = menuItemDisplayName(item, lang);
  const isSoftDrink = item.barSubcategory === "soft";
  const isSpirits = item.barSubcategory === "spirits";
  const isBeer = item.barSubcategory === "beer";
  const isWine = item.barSubcategory === "wine";
  const isMinimalBarCard = isSoftDrink || isSpirits;
  const isCocktail = item.barSubcategory === "cocktail";
  /** Poster-test: напиток целиком над текстом и нижней навигацией. */
  const posterTestFullDrinkDetail = isPosterTest && (isCocktail || isBeer);
  /** Пиво и вино — целиком в кадре, без кропа как у коктейлей с object-cover */
  const detailImageContain = isMinimalBarCard || isBeer || isWine || posterTestFullDrinkDetail;
  const tinctureDetailRimFocus =
    item.barSubcategory === "tincture" && TINCTURE_RIM_FOCUS_IDS.has(item.id);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{
        opacity: isExiting ? 0 : 1,
        scale: isExiting ? 0.98 : 1,
        y: isExiting ? 24 : dragY * 0.4,
      }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      onAnimationComplete={() => {
        if (isExiting) handleCloseComplete();
      }}
      className="fixed inset-0 z-[1100] flex flex-col bg-black origin-center"
      style={{ touchAction: "pan-y" }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Кнопка Назад */}
      <button
        type="button"
        onClick={runClose}
        className="absolute left-4 top-[max(18px,calc(env(safe-area-inset-top)+6px))] z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white shadow-lg backdrop-blur-md hover:bg-black/90"
        aria-label={t("back")}
      >
        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      {/* Счётчик позиции */}
      {items.length > 1 && (
        <div className="absolute right-4 top-[max(18px,calc(env(safe-area-inset-top)+6px))] z-20 rounded-full bg-black/50 px-3 py-1.5 text-sm font-medium text-white/90 backdrop-blur-sm">
          {currentIndex + 1} / {items.length}
        </div>
      )}

      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={item.id}
          initial={{
            opacity: slideDirection === 0 ? 1 : 0,
            y: slideDirection === 0 ? 0 : slideDirection > 0 ? 80 : -80,
          }}
          animate={{ opacity: 1, y: dragY * 0.4 }}
          exit={{ opacity: 0, y: slideDirection > 0 ? -80 : 80 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className={posterTestFullDrinkDetail ? "absolute inset-0 flex flex-col" : "absolute inset-0"}
        >
          {/* Фото / иллюстрация на весь экран */}
          <div
            className={
              posterTestFullDrinkDetail
                ? "relative min-h-0 w-full flex-1 overflow-hidden bg-black px-3 pb-1 pt-[max(4.75rem,calc(env(safe-area-inset-top)+4.25rem))]"
                : `absolute inset-0 overflow-hidden ${item.category === "hookah" ? "bg-gradient-to-b from-zinc-900 via-black to-black" : ""}`
            }
          >
            <SmartImage
              src={getAssetUrl(item.image)}
              alt={displayName}
              className={
                item.category === "hookah"
                  ? "h-full min-h-full w-full min-w-full object-cover object-center"
                  : item.barSubcategory === "tincture"
                    ? `h-full w-full origin-center scale-[1.08] object-contain will-change-transform ${
                        tinctureDetailRimFocus ? "object-[50%_42%]" : "object-center"
                      }`
                    : detailImageContain
                      ? isWine
                          ? "h-full w-full object-contain object-bottom"
                          : "h-full w-full object-contain object-center"
                      : "h-full w-full object-cover object-center"
              }
            />
            {item.barSubcategory === "tincture" && (
              <div
                className="pointer-events-none absolute inset-0 z-[1]"
                aria-hidden
                style={{
                  boxShadow: "inset 0 0 0 1px rgb(0,0,0)",
                  background: `
                    radial-gradient(ellipse 110% 110% at 50% 42%, rgba(0,0,0,0) 28%, rgba(0,0,0,0.5) 62%, rgb(0,0,0) 100%),
                    linear-gradient(to top, rgb(0,0,0) 0%, rgba(0,0,0,0.75) 18%, transparent 42%),
                    linear-gradient(to bottom, rgba(0,0,0,0.98) 0%, transparent 18%),
                    linear-gradient(to right, rgba(0,0,0,0.98) 0%, transparent 14%),
                    linear-gradient(to left, rgba(0,0,0,0.98) 0%, transparent 14%)
                  `,
                }}
              />
            )}
          </div>

          {/* Градиент внизу — на poster-test у коктейлей и пива текст стоит под фото, без перекрытия напитка */}
          {!posterTestFullDrinkDetail && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 min-h-[280px] z-[2]"
              style={{
                height: isMinimalBarCard ? "28vh" : "40vh",
                background: `linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.98) 15%, rgba(0,0,0,0.9) 35%, rgba(0,0,0,0.6) 55%, rgba(0,0,0,0.25) 78%, rgba(0,0,0,0) 100%)`,
              }}
            />
          )}

          {/* Текст в тёмной зоне: крупное название, описание, цена, граммовка/объём */}
          <div
            className={
              posterTestFullDrinkDetail
                ? "relative z-[3] shrink-0 bg-black px-4 pb-[max(calc(6rem+1cm),calc(env(safe-area-inset-bottom)+5rem+1cm))] pt-3"
                : "absolute inset-x-0 bottom-0 z-[3] px-4 pb-[max(calc(6rem+1cm),calc(env(safe-area-inset-bottom)+5rem+1cm))] pt-10"
            }
          >
            {isSoftDrink ? (
              <div className="space-y-2">
                <h2 className="text-2xl font-semibold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-3xl">
                  {displayName}
                </h2>
                {item.grammage && (
                  <p className="text-base text-white/75 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">{item.grammage}</p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-xl font-semibold text-[#D4AF37] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:text-2xl">
                    {formatVnd(item.price)} VND
                  </p>
                  {renderDetailCartAction?.(item)}
                </div>
              </div>
            ) : isSpirits ? (
              <div className="space-y-2">
                <h2 className="text-2xl font-semibold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-3xl">
                  {displayName}
                </h2>
                <p className="text-base text-white/75 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {item.grammage ?? t("unit_vol_short")}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-xl font-semibold text-[#D4AF37] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:text-2xl">
                    {formatVnd(item.price)} VND
                  </p>
                  {renderDetailCartAction?.(item)}
                </div>
              </div>
            ) : (
            <div className="space-y-3">
              {item.badge === "hit" && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-black"
                  style={{ backgroundColor: "#F59E0B", boxShadow: "0 0 14px rgba(245,158,11,0.5)" }}
                >
                  <span>🔥</span>
                  <span>{t("hit_sales")}</span>
                </span>
              )}
              <h2 className="text-2xl font-semibold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-3xl">
                {displayName}
              </h2>
              {item.abv && (
                <p className="text-base font-semibold tabular-nums text-[#fde68a] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {t("alcohol_label").replace("{abv}", item.abv)}
                </p>
              )}
              {strengthKey && (
                <span
                  className="mt-1.5 inline-flex w-fit rounded-full px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide"
                  style={{
                    backgroundColor:
                      item.strength === "weak"
                        ? "rgba(34,197,94,0.3)"
                        : item.strength === "medium"
                          ? "rgba(245,158,11,0.3)"
                          : "rgba(239,68,68,0.3)",
                    color:
                      item.strength === "weak"
                        ? "#86efac"
                        : item.strength === "medium"
                          ? "#fcd34d"
                          : "#fca5a5",
                  }}
                >
                  {t(strengthKey)}
                </span>
              )}
              <p
                className={
                  item.category === "hookah"
                    ? "text-[15px] leading-snug text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                    : "line-clamp-3 text-[15px] leading-snug text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                }
              >
                {item.category === "hookah"
                  ? hookahDescriptionForCard(menuItemDisplayDescription(item, lang) || "")
                  : menuItemDisplayDescription(item, lang) || t("default_food_desc")}
              </p>
              {item.category === "hookah" && item.tobacco && (
                <p className="text-sm font-medium text-white/85 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {t("tobacco_label").replace("{tobacco}", item.tobacco)}
                </p>
              )}
              {item.category === "hookah" && item.flavor && (
                <p className="text-sm text-white/75 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {t("flavor_label").replace("{flavor}", item.flavor)}
                </p>
              )}
              {item.taste && (
                <p className="text-sm text-white/75 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {menuItemDisplayTaste(item, lang)}
                </p>
              )}
              {item.category === "food" && item.pairing && item.pairing.length > 0 && (
                <p className="text-sm text-white/70 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {item.pairing
                    .map((p) =>
                      p === "beer"
                        ? t("pairing_with_beer")
                        : p === "cocktail"
                          ? t("pairing_with_cocktail")
                          : t("pairing_with_wine")
                    )
                    .join(", ")}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <p className="text-xl font-semibold text-[#D4AF37] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:text-2xl">
                  {formatVnd(item.price)} VND
                </p>
                <p className="text-sm text-white/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {item.category === "hookah"
                    ? t("unit_hookah")
                    : (item.grammage ??
                      (item.category === "cocktail"
                        ? item.barSubcategory === "tincture"
                          ? t("unit_vol_short")
                          : item.barSubcategory === "wine"
                            ? t("unit_wine_glass")
                            : t("unit_glass")
                        : t("unit_food")))}
                </p>
                {renderDetailCartAction?.(item)}
              </div>
            </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
