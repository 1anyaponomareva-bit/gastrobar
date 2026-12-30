"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { PosterFoodMenuItem } from "@/lib/poster/mapProducts";
import {
  barUnitPrice,
  cartKey,
  displayFoodName,
  formatVnd,
  selectedCartPrice,
  type CartItem,
} from "@/lib/poster/posterTestCartHelpers";
import {
  loadPosterTestCartItems,
  savePosterTestCartItems,
} from "@/lib/poster/posterTestCartStorage";
import { useTranslation } from "@/lib/useTranslation";

type PosterTestCartContextValue = {
  cartItems: CartItem[];
  cartCount: number;
  cartTotal: number;
  checkoutOpen: boolean;
  checkoutStep: "cart";
  openCart: () => void;
  closeCart: () => void;
  addItemToCart: (
    item: PosterFoodMenuItem,
    selectedSausageId: string,
    options?: { openCart?: boolean; selectedOptionIds?: string[] },
  ) => string | null;
  addBarItemToCart: (
    item: { id: string; price: string },
    displayName: string,
    options?: { openCart?: boolean },
  ) => string | null;
  updateCartQuantity: (key: string, nextQuantity: number) => void;
};

const PosterTestCartContext = createContext<PosterTestCartContextValue | null>(null);

export function usePosterTestCart(): PosterTestCartContextValue {
  const value = useContext(PosterTestCartContext);
  if (!value) {
    throw new Error("usePosterTestCart must be used within PosterTestCartProvider");
  }
  return value;
}

function CartCloseButton({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/80"
      aria-label={t("poster_test_to_menu")}
      onClick={onClose}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
      </svg>
    </button>
  );
}

function CartItemRow({
  item,
  onUpdateQuantity,
}: {
  item: CartItem;
  onUpdateQuantity: (key: string, nextQuantity: number) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl bg-white/[0.06] p-4">
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{item.name}</p>
          {item.selectedSausageLabel ? (
            <p className="mt-1 text-xs text-white/50">{item.selectedSausageLabel}</p>
          ) : null}
          {item.selectedOptionLabels?.length ? (
            <p className="mt-1 text-xs text-white/50">+ {item.selectedOptionLabels.join(", ")}</p>
          ) : null}
          <p className="mt-2 text-sm text-amber-200">{formatVnd(item.unitPrice)} VND</p>
        </div>
        <button
          type="button"
          className="h-8 rounded-full px-2 text-xs text-white/45"
          onClick={() => onUpdateQuantity(item.key, 0)}
        >
          {t("poster_test_remove")}
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center rounded-full border border-white/10">
          <button
            type="button"
            className="h-9 w-10 text-lg text-white/75"
            onClick={() => onUpdateQuantity(item.key, item.quantity - 1)}
          >
            −
          </button>
          <span className="w-9 text-center text-sm">{item.quantity}</span>
          <button
            type="button"
            className="h-9 w-10 text-lg text-white/75"
            onClick={() => onUpdateQuantity(item.key, item.quantity + 1)}
          >
            +
          </button>
        </div>
        <span className="text-sm font-semibold">
          {formatVnd(item.unitPrice * item.quantity)} VND
        </span>
      </div>
    </div>
  );
}

export function PosterTestCartProvider({ children }: { children: ReactNode }) {
  const { lang, t } = useTranslation();

  const [cartHydrated, setCartHydrated] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderComment, setOrderComment] = useState("");

  useEffect(() => {
    setCartItems(loadPosterTestCartItems());
    setCartHydrated(true);
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    savePosterTestCartItems(cartItems);
  }, [cartItems, cartHydrated]);

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cartItems],
  );
  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  );

  const openCart = useCallback(() => {
    setCheckoutOpen(true);
  }, []);

  const closeCart = useCallback(() => {
    setCheckoutOpen(false);
  }, []);

  const addItemToCart = useCallback(
    (
      item: PosterFoodMenuItem,
      selectedSausageId: string,
      options?: { openCart?: boolean; selectedOptionIds?: string[] },
    ) => {
      const selectedOptionIds = options?.selectedOptionIds ?? [];
      const price = selectedCartPrice(item, selectedSausageId, selectedOptionIds);
      if (price.unitPrice <= 0) {
        return t("poster_test_price_error");
      }

      const key = cartKey(item.id, price.selectedSausageId, selectedOptionIds);
      setCartItems((current) => {
        const existing = current.find((entry) => entry.key === key);
        if (existing) {
          return current.map((entry) =>
            entry.key === key ? { ...entry, quantity: entry.quantity + 1 } : entry,
          );
        }
        return [
          ...current,
          {
            key,
            id: item.id,
            name: displayFoodName(item, lang),
            quantity: 1,
            unitPrice: price.unitPrice,
            selectedSausageId: price.selectedSausageId,
            selectedSausageLabel: price.selectedSausageLabel,
            selectedOptionIds: price.selectedOptionIds,
            selectedOptionLabels: price.selectedOptionLabels,
          },
        ];
      });
      if (options?.openCart !== false) {
        openCart();
      }
      return null;
    },
    [lang, openCart, t],
  );

  const addBarItemToCart = useCallback(
    (
      item: { id: string; price: string },
      displayName: string,
      options?: { openCart?: boolean },
    ) => {
      const unitPrice = barUnitPrice(item);
      if (unitPrice <= 0) {
        return t("poster_test_price_error");
      }

      const key = item.id;
      setCartItems((current) => {
        const existing = current.find((entry) => entry.key === key);
        if (existing) {
          return current.map((entry) =>
            entry.key === key ? { ...entry, quantity: entry.quantity + 1 } : entry,
          );
        }
        return [
          ...current,
          {
            key,
            id: item.id,
            name: displayName,
            quantity: 1,
            unitPrice,
          },
        ];
      });
      if (options?.openCart !== false) {
        openCart();
      }
      return null;
    },
    [openCart, t],
  );

  const updateCartQuantity = useCallback((key: string, nextQuantity: number) => {
    setCartItems((current) => {
      if (nextQuantity <= 0) return current.filter((item) => item.key !== key);
      return current.map((item) =>
        item.key === key ? { ...item, quantity: Math.min(99, nextQuantity) } : item,
      );
    });
  }, []);

  const contextValue = useMemo(
    () => ({
      cartItems,
      cartCount,
      cartTotal,
      checkoutOpen,
      checkoutStep: "cart" as const,
      openCart,
      closeCart,
      addItemToCart,
      addBarItemToCart,
      updateCartQuantity,
    }),
    [
      addBarItemToCart,
      addItemToCart,
      cartCount,
      cartItems,
      cartTotal,
      checkoutOpen,
      closeCart,
      openCart,
      updateCartQuantity,
    ],
  );

  const modalTitle = t("poster_test_cart_title");

  return (
    <PosterTestCartContext.Provider value={contextValue}>
      {children}

      {checkoutOpen ? (
        <div
          className="fixed inset-0 z-[2200] flex items-end justify-center bg-black/80 px-0 pb-0 pt-[env(safe-area-inset-top,0px)] backdrop-blur-sm sm:items-center sm:px-4 sm:py-6"
          role="dialog"
          aria-modal="true"
          aria-label={modalTitle}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeCart();
            }
          }}
        >
          <div className="mx-auto flex max-h-[min(92dvh,calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)))] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#080808] text-white shadow-2xl sm:max-h-[min(88dvh,calc(100dvh-48px))] sm:rounded-[28px]">
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
              <CartCloseButton onClose={closeCart} />
              <div className="min-w-0 flex-1">
                <p className="text-xs uppercase tracking-[0.18em] text-white/45">
                  {t("poster_test_for_bartender")}
                </p>
                <h2 className="truncate text-lg font-semibold">{modalTitle}</h2>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {cartItems.length === 0 ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-center text-sm text-white/55">
                  <span className="text-3xl" aria-hidden="true">
                    🛒
                  </span>
                  <p>{t("poster_test_cart_empty")}</p>
                  <button
                    type="button"
                    className="rounded-2xl border border-white/15 px-4 py-2 text-sm text-white/80"
                    onClick={closeCart}
                  >
                    {t("poster_test_to_menu")}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="rounded-2xl border border-amber-300/25 bg-amber-300/10 px-4 py-3 text-sm leading-relaxed text-amber-100">
                    {t("poster_test_show_bartender")}
                  </p>
                  {cartItems.map((item) => (
                    <CartItemRow
                      key={item.key}
                      item={item}
                      onUpdateQuantity={updateCartQuantity}
                    />
                  ))}
                  <label className="mt-2 block">
                    <span className="mb-2 block text-xs uppercase tracking-[0.16em] text-white/45">
                      {t("poster_test_order_comment_label")}
                    </span>
                    <textarea
                      value={orderComment}
                      onChange={(event) => setOrderComment(event.target.value)}
                      className="min-h-[88px] w-full rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm outline-none focus:border-amber-300/60"
                      placeholder={t("poster_test_order_comment_placeholder")}
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-white/10 px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:px-5 sm:pb-4">
              {cartItems.length > 0 ? (
                <>
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-sm text-white/55">{t("food_byo_total")}</span>
                    <span className="text-lg font-semibold">{formatVnd(cartTotal)} VND</span>
                  </div>
                  <p className="text-center text-sm font-medium leading-relaxed text-white">
                    {t("poster_test_show_bartender")}
                  </p>
                </>
              ) : null}
              {cartItems.length === 0 ? (
                <button
                  type="button"
                  className="w-full rounded-2xl bg-amber-300 px-5 py-3.5 text-sm font-semibold text-black"
                  onClick={closeCart}
                >
                  {t("poster_test_to_menu")}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </PosterTestCartContext.Provider>
  );
}
