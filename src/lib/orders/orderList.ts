import { contentQtyInBaseUnit } from "../erp/orderPackaging";
import { productDisplayName, type ProductNameLocale } from "../erp/productName";
import { vietnamIsoDate } from "./datetime";
import { orderPdfLineCode, orderPdfPrintWarehouse, type OrderPdfInput, type OrderPdfKind } from "./orderPdfTypes";
import { formatQty, isPositiveQty, lineOpenReceiveQty, parseQty, receiveLineUnits, type ReceiveMode } from "./qty";
import type { OrderLineDetail, OrderProduct, OrderProductPack, OrderStatus, OrderWarehouse } from "./types";

export type SelectionRow = { packId: string | null; qty: string; looseQty?: string };

export type SelectionMap = Record<string, SelectionRow>;

export type PlaceDialogPhase = "closed" | "open" | "submitted";

export type CatalogSortable = {
  id: string;
  nameEn?: string | null;
  nameVn?: string | null;
};

/** Mixed RU / Latin / VN names on Order List. UI locale picks the primary collation. */
export const CATALOG_NAME_LOCALES: Record<ProductNameLocale, string[]> = {
  ru: ["ru", "en", "vi"],
  en: ["en", "ru", "vi"],
  vn: ["vi", "en", "ru"],
};

export function compareCatalogNames(a: string, b: string, locale: ProductNameLocale = "ru"): number {
  return a.localeCompare(b, CATALOG_NAME_LOCALES[locale], { sensitivity: "base", numeric: true });
}

export function catalogItemName(
  product: { nameEn?: string | null; nameVn?: string | null },
  locale: ProductNameLocale = "ru",
): string {
  return productDisplayName({ locale, nameEn: product.nameEn, nameVn: product.nameVn });
}

/** Catalog pack label: RU/EN → English `label`; VN → `nameVn` if filled, else English. */
export function orderPackDisplayName(
  pack: Pick<OrderProductPack, "label"> & { nameVn?: string | null },
  locale: ProductNameLocale = "ru",
): string {
  return productDisplayName({ locale, nameEn: pack.label, nameVn: pack.nameVn }, locale);
}

export const ALL_SUPPLIER_TAB = "all";
export const ALL_CATEGORY_TAB = ALL_SUPPLIER_TAB;
export const UNCATEGORIZED_CATEGORY_TAB = "uncategorized";

export type CatalogCategory = { id: string; name: string };

export type CategoryGroup<T> = { id: string; name: string; products: T[] };

export type SupplierTabChip = { id: string; label: string; count: number };

/** Employee and admin Order List: A–Z by the language-switcher name. Ignores `staff_sort`. */
export function sortCatalogProducts<T extends CatalogSortable>(products: T[], locale: ProductNameLocale = "ru"): T[] {
  return [...products].sort(
    (a, b) => compareCatalogNames(catalogItemName(a, locale), catalogItemName(b, locale), locale) || a.id.localeCompare(b.id),
  );
}

/** Staff yellow: a row is selected when its quantity is greater than zero. */
export function isMarkedQty(qty: string | number | null | undefined): boolean {
  return isPositiveQty(qty);
}

export function isProductMarked(productId: string, selection: SelectionMap): boolean {
  const row = selection[productId];
  if (!row) return false;
  return isMarkedQty(row.qty) || isMarkedQty(row.looseQty);
}

/** Badge on a supplier tab = count of selected rows whose current/default supplier is that supplier. */
export function supplierBadgeCounts(
  products: Array<{ id: string; supplierId: string | null }>,
  selection: SelectionMap,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const product of products) {
    if (!product.supplierId || !isProductMarked(product.id, selection)) continue;
    counts.set(product.supplierId, (counts.get(product.supplierId) ?? 0) + 1);
  }
  return counts;
}

/** Horizontal supplier chips under Order List: All is separate; each supplier carries its yellow badge count. */
export function supplierTabChips(
  suppliers: Array<{ id: string; name: string }>,
  products: Array<{ id: string; supplierId: string | null }>,
  selection: SelectionMap,
  locale: ProductNameLocale = "ru",
): SupplierTabChip[] {
  const counts = supplierBadgeCounts(products, selection);
  return [...suppliers]
    .sort((a, b) => compareCatalogNames(a.name, b.name, locale) || a.id.localeCompare(b.id))
    .map((supplier) => ({
      id: supplier.id,
      label: supplier.name,
      count: counts.get(supplier.id) ?? 0,
    }));
}

export function filterBySupplierTab<T extends { supplierId: string | null }>(products: T[], tab: string): T[] {
  if (!tab || tab === ALL_SUPPLIER_TAB) return products;
  return products.filter((product) => product.supplierId === tab);
}

export function filterByCategory<T extends { categoryId: string | null }>(products: T[], categoryId: string): T[] {
  if (!categoryId || categoryId === ALL_CATEGORY_TAB) return products;
  if (categoryId === UNCATEGORIZED_CATEGORY_TAB) return products.filter((product) => !product.categoryId);
  return products.filter((product) => product.categoryId === categoryId);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** True when the on-screen category title is a real name, not empty / not a DB id. */
export function isUsableCategoryName(name: string | null | undefined): boolean {
  const trimmed = (name ?? "").trim();
  return Boolean(trimmed) && !UUID_RE.test(trimmed);
}

/** Never show raw DB ids in chips — empty / UUID-looking names fall back to a label. */
export function catalogCategoryLabel(name: string | null | undefined, fallback: string): string {
  return isUsableCategoryName(name) ? (name ?? "").trim() : fallback;
}

function resolvedCategoryName(
  product: { categoryName: string | null; categoryNameVn?: string | null },
  locale: ProductNameLocale,
): string {
  return productDisplayName({
    locale,
    nameEn: product.categoryName,
    nameVn: product.categoryNameVn,
  }).trim();
}

/**
 * Products whose category has no human name (or the name is a UUID) are treated as
 * uncategorized for chips/filters — staff must not see raw database ids.
 */
export function withVisibleCategories<
  T extends { categoryId: string | null; categoryName: string | null; categoryNameVn?: string | null },
>(products: T[], locale: ProductNameLocale = "ru"): T[] {
  return products.map((product) => {
    if (!product.categoryId) return product;
    if (isUsableCategoryName(resolvedCategoryName(product, locale))) return product;
    return { ...product, categoryId: null, categoryName: null, categoryNameVn: null };
  });
}

/** Category chips/headers A–Z by the language-switcher name. */
export function catalogCategories(
  products: Array<{ categoryId: string | null; categoryName: string | null; categoryNameVn?: string | null }>,
  locale: ProductNameLocale = "ru",
  unnamed = "—",
): CatalogCategory[] {
  const seen = new Map<string, CatalogCategory>();
  for (const product of withVisibleCategories(products, locale)) {
    if (!product.categoryId || seen.has(product.categoryId)) continue;
    const name = resolvedCategoryName(product, locale);
    seen.set(product.categoryId, {
      id: product.categoryId,
      name: catalogCategoryLabel(name, unnamed),
    });
  }
  return [...seen.values()].sort((a, b) => compareCatalogNames(a.name, b.name, locale) || a.id.localeCompare(b.id));
}

export type CategoryChipLabels = { all: string; uncategorized: string; unnamed?: string };

/** Chip bar: All, named categories A–Z, Uncategorized last when any item has no category. */
export function catalogCategoryChips(
  products: Array<{ categoryId: string | null; categoryName: string | null; categoryNameVn?: string | null }>,
  locale: ProductNameLocale = "ru",
  labels: CategoryChipLabels,
): CatalogCategory[] {
  const visible = withVisibleCategories(products, locale);
  const chips: CatalogCategory[] = [{ id: ALL_CATEGORY_TAB, name: labels.all }, ...catalogCategories(visible, locale, labels.unnamed ?? labels.uncategorized)];
  if (visible.some((product) => !product.categoryId)) {
    chips.push({ id: UNCATEGORIZED_CATEGORY_TAB, name: labels.uncategorized });
  }
  return chips;
}

export type GroupProductsOptions = {
  locale?: ProductNameLocale;
  uncategorizedName?: string;
};

/** Category sections A–Z, items A–Z inside each, uncategorized last. Yellow rows stay in their group. */
export function groupProductsByCategory<T extends { id: string; categoryId: string | null } & CatalogSortable>(
  products: T[],
  categories: CatalogCategory[],
  options: GroupProductsOptions = {},
): CategoryGroup<T>[] {
  const locale = options.locale ?? "ru";
  const uncategorizedName = options.uncategorizedName ?? "";
  const groups: CategoryGroup<T>[] = [];
  const orderedCategories = [...categories].sort(
    (a, b) => compareCatalogNames(a.name, b.name, locale) || a.id.localeCompare(b.id),
  );
  for (const category of orderedCategories) {
    const list = sortCatalogProducts(
      products.filter((product) => product.categoryId === category.id),
      locale,
    );
    if (list.length) groups.push({ id: category.id, name: category.name, products: list });
  }
  const known = new Set(orderedCategories.map((category) => category.id));
  const rest = sortCatalogProducts(
    products.filter((product) => !product.categoryId || !known.has(product.categoryId)),
    locale,
  );
  if (rest.length) groups.push({ id: "", name: uncategorizedName, products: rest });
  return groups;
}

/** Supplier page helper: selected (yellow) rows first, original order kept inside each group. */
export function selectedFirst<T extends { id: string }>(products: T[], selection: SelectionMap): T[] {
  const marked: T[] = [];
  const rest: T[] = [];
  for (const product of products) {
    if (isProductMarked(product.id, selection)) marked.push(product);
    else rest.push(product);
  }
  return [...marked, ...rest];
}

/**
 * Staff admin drag: the dragged ids keep their slots in the full list,
 * and take the new relative order.
 */
export function reorderSubset(allIds: string[], movedIds: string[]): string[] {
  const inList = new Set(allIds);
  const queue = movedIds.filter((id) => inList.has(id));
  const moved = new Set(queue);
  let next = 0;
  return allIds.map((id) => (moved.has(id) ? queue[next++] : id));
}

/**
 * Public /orders Pre-order and Отправить PDF: open the share sheet in the tap,
 * then persist the draft. Awaiting POST before share drops the user gesture.
 */
export const ORDER_PDF_TAP_STEPS = ["share", "save-draft"] as const;

/** Place runs only after the dialog Submit, never on «Заказал у поставщика» alone. */
export function reducePlaceDialog(phase: PlaceDialogPhase, action: "open" | "cancel" | "submit"): PlaceDialogPhase {
  if (action === "open") return "open";
  if (action === "cancel") return "closed";
  if (phase === "open" && action === "submit") return "submitted";
  return phase;
}

export function shouldPlaceAfterDialog(phase: PlaceDialogPhase): boolean {
  return phase === "submitted";
}

/** Placed supplier orders: after Order, including later receive/close. Not draft/pre-order. */
export const PLACED_ORDER_STATUSES: readonly OrderStatus[] = ["ordered", "partial", "received", "closed"];

/** Received/closed sit at the bottom of Заказы. Draft/ordered/partial stay on top. */
export function isHistoryDoneStatus(status: string | null | undefined): boolean {
  return status === "received" || status === "closed";
}

/** CSS class for the status pill. Ordered is green, received/closed are gray (see orders.css). */
export function orderStatusClass(status: string): string {
  return `orders-status ${status}`;
}

type HistorySortable = {
  status: string;
  receivedAt?: string | null;
  placedAt?: string | null;
  createdAt?: string | null;
  id?: string;
};

function historyInstantMs(order: HistorySortable): number {
  const raw = (isHistoryDoneStatus(order.status) ? order.receivedAt : null) || order.placedAt || order.createdAt || "";
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

/** Open orders first (newest first), received/closed at the bottom (newest first). */
export function sortOrdersForHistory<T extends HistorySortable>(orders: T[]): T[] {
  return [...orders].sort((a, b) => {
    const done = Number(isHistoryDoneStatus(a.status)) - Number(isHistoryDoneStatus(b.status));
    if (done) return done;
    return historyInstantMs(b) - historyInstantMs(a) || String(a.id ?? "").localeCompare(String(b.id ?? ""));
  });
}

function asUuid(value: unknown): string {
  const text = String(value ?? "").trim();
  return UUID_RE.test(text) ? text : "";
}

export type ReceiveFormLine = {
  orderLineId: string;
  product_id: string;
  pack_id: string | null;
  remainingQty: number;
  baseUnit: string;
  mode: ReceiveMode;
  actualText: string;
  actualUnit: string;
};

/**
 * Kitchen receive rows. Must not throw on missing qty, unit `"1"`, or empty lines
 * (Samsung Internet showed a raw Postgres error on SANNA / Water).
 */
export function receiveFormLines(order: { lines?: Array<Partial<OrderLineDetail>> | null }): ReceiveFormLine[] {
  const lines = Array.isArray(order.lines) ? order.lines : [];
  const result: ReceiveFormLine[] = [];
  for (const line of lines) {
    try {
      const remaining = lineOpenReceiveQty(line);
      const ordered = parseQty(line.orderedQty);
      const qty = remaining > 0 ? remaining : ordered;
      if (!(qty > 0)) continue;
      const stockUnit = orderLineBaseUnit({
        orderedQty: ordered,
        packQty: line.packQty,
        packQtyBase: line.packQtyBase,
        qtyBase: line.qtyBase,
        packLabel: line.packLabel ?? "",
        unit: line.unit ?? "",
        baseUnit: line.baseUnit,
      });
      const units = receiveLineUnits(stockUnit);
      const baseUnit = units[0] || "";
      result.push({
        orderLineId: asUuid(line.id) || asUuid(line.product_id),
        product_id: String(line.product_id ?? ""),
        pack_id: line.pack_id ?? null,
        remainingQty: qty,
        baseUnit,
        mode: "as_ordered",
        actualText: "",
        actualUnit: baseUnit,
      });
    } catch {
      /* skip a bad row rather than crash receive */
    }
  }
  return result;
}

export function isPlacedOrderStatus(status: string | null | undefined): boolean {
  return status === "ordered" || status === "partial" || status === "received" || status === "closed";
}

type ZaloSource = {
  zaloUrl?: string | null;
  zalo_url?: string | null;
};

function zaloRaw(source: ZaloSource | string | null | undefined): string {
  if (typeof source === "string" || source == null) return String(source ?? "").trim();
  return String(source.zaloUrl ?? source.zalo_url ?? "").trim();
}

/** Deeplink into the stored Zalo group/chat. Rejects blank, non-https, and non-zalo.me hosts. */
export function supplierZaloHref(source: ZaloSource | string | null | undefined): string | null {
  const raw = zaloRaw(source);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (host !== "zalo.me" && host !== "www.zalo.me") return null;
    if (!url.pathname || url.pathname === "/") return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Show the open-in-Zalo control only for a placed order that has a real group URL. */
export function shouldShowOrderZalo(
  status: string | null | undefined,
  source: ZaloSource | string | null | undefined,
): boolean {
  return isPlacedOrderStatus(status) && Boolean(supplierZaloHref(source));
}

/** Bare stock UOM (`kg`, `l`) — not a supplier фасовка. Kept only when no Box/Pack/… exists. */
export function isBareStockPackLabel(label: string | null | undefined): boolean {
  return /^(kg|g|gr|l|ml|pcs|pc|1|1\s*kg|1\s*l)$/i.test(String(label || "").replace(/\s+/g, " ").trim());
}

/**
 * Orders to suppliers use erp_product_packs фасовка (Box 25 kg, Pack 500 g…).
 * Drop bare kg/l companions so the PDF cannot silently switch to loose weight.
 */
export function orderFacingPacks(packs: OrderProductPack[]): OrderProductPack[] {
  if (packs.length <= 1) return packs;
  const real = packs.filter((pack) => !isBareStockPackLabel(pack.label));
  return real.length > 0 ? real : packs;
}

export function defaultPackId(product: Pick<OrderProduct, "packs">): string | null {
  const packs = orderFacingPacks(product.packs);
  return packs.find((pack) => pack.is_default)?.pack_id ?? packs[0]?.pack_id ?? null;
}

export function packOf(product: Pick<OrderProduct, "packs">, packId: string | null) {
  const packs = orderFacingPacks(product.packs);
  return packs.find((pack) => pack.pack_id === packId) ?? packs[0] ?? null;
}

export function packsForSupplier(product: Pick<OrderProduct, "packs">, supplierId: string | null): OrderProductPack[] {
  const facing = orderFacingPacks(product.packs);
  if (!supplierId) return facing;
  const scoped = facing.filter((pack) => !pack.supplierId || pack.supplierId === supplierId);
  return scoped.length ? scoped : facing;
}

export function productForSupplierTab(product: OrderProduct, supplierId: string | null): OrderProduct {
  const packs = packsForSupplier(product, supplierId);
  if (packs === product.packs) return product;
  return { ...product, packs };
}

export function selectionForSupplier(
  products: Array<{ id: string }>,
  selection: SelectionMap,
): SelectionMap {
  const next: SelectionMap = {};
  for (const product of products) {
    const row = selection[product.id];
    if (row) next[product.id] = row;
  }
  return next;
}

export function clearSupplierSelection(selection: SelectionMap, productIds: string[]): SelectionMap {
  const remove = new Set(productIds);
  const next: SelectionMap = {};
  for (const [id, row] of Object.entries(selection)) {
    if (!remove.has(id)) next[id] = row;
  }
  return next;
}

export function clearQuantities(selection: SelectionMap, productIds: string[], packIdOf: (id: string) => string | null): SelectionMap {
  const next = { ...selection };
  for (const id of productIds) {
    next[id] = { packId: selection[id]?.packId ?? packIdOf(id), qty: "", looseQty: "" };
  }
  return next;
}

export function filledProductIds(products: Array<{ id: string }>, selection: SelectionMap): string[] {
  return products
    .filter((product) => {
      const row = selection[product.id];
      return Boolean((row?.qty ?? "").trim() || (row?.looseQty ?? "").trim());
    })
    .map((product) => product.id);
}

export type OrderLineContents = {
  /** Base qty in one bag (order_pack_*), e.g. Hotdog 5 kg or semi 20 pcs. */
  bag: number | null;
  /** Base qty in one loose piece: фасовка qty_base (500 g → 0.5 kg); 1 for semi pcs. */
  piece: number | null;
  /** How many pieces fit in one bag when bag÷piece is whole (Hotdog: 10). */
  piecesPerBag: number | null;
};

type ContentsProduct = Pick<OrderProduct, "orderPackContentQty" | "orderPackContentUnit" | "type" | "unit" | "packs">;

function piecesPerBagOf(bag: number | null, piece: number | null): number | null {
  if (bag == null || !(bag > 0) || piece == null || !(piece > 0)) return null;
  const n = bag / piece;
  const rounded = Math.round(n);
  if (Math.abs(n - rounded) > 1e-6 || !(rounded >= 1)) return null;
  return rounded;
}

/**
 * Bag = order_pack_* (Hotdog: 1 bag = 5 kg = 10 × 0.5 kg). Piece = фасовка Pack (500 g).
 * Semi-finished: bag = pcs per bag, piece = 1 pcs.
 */
export function orderLineContents(product: ContentsProduct, packId: string | null): OrderLineContents {
  const bag = contentQtyInBaseUnit(
    product.orderPackContentQty,
    product.orderPackContentUnit || product.unit,
    product.unit,
  );
  if (product.type === "semi_finished") {
    return { bag, piece: bag ? 1 : null, piecesPerBag: bag && bag > 0 ? Math.round(bag) : null };
  }
  const pack = packOf(product, packId);
  const piece = pack && pack.qty_base > 0 ? pack.qty_base : null;
  return { bag, piece, piecesPerBag: piecesPerBagOf(bag, piece) };
}

/**
 * Bag qty UI/print only for semi-finished (20 pcs/bag).
 * Ingredients (Hotdog, Bacon) order/print by erp_product_packs фасовка — Pack (500 g), not bag 5 kg.
 */
export function orderLineOrdersByBag(product: Pick<ContentsProduct, "type" | "orderPackContentQty" | "orderPackContentUnit" | "unit">): boolean {
  if (product.type !== "semi_finished") return false;
  const bag = contentQtyInBaseUnit(
    product.orderPackContentQty,
    product.orderPackContentUnit || product.unit,
    product.unit,
  );
  return bag != null && bag > 0;
}

/** Semi bag×content + loose pcs → base. Ingredients: pack count (server × qty_base). */
export function selectionLineBaseQty(product: ContentsProduct, row: SelectionRow | undefined): number {
  if (!row) return 0;
  const packs = parseQty(row.qty);
  const loose = parseQty(row.looseQty);
  if (orderLineOrdersByBag(product)) {
    const { bag, piece } = orderLineContents(product, row.packId);
    const packPart = bag != null && bag > 0 && packs > 0 ? packs * bag : 0;
    const loosePart = loose > 0 ? loose * (piece ?? 1) : 0;
    return Math.round((packPart + loosePart) * 1000) / 1000;
  }
  return packs > 0 ? packs : 0;
}

export function selectionDraftLines(
  products: Array<ContentsProduct & Pick<OrderProduct, "id">>,
  selection: SelectionMap,
): Array<{ product_id: string; pack_id: string | null; qty: number }> {
  const lines: Array<{ product_id: string; pack_id: string | null; qty: number }> = [];
  for (const product of products) {
    const row = selection[product.id];
    if (!row) continue;
    const qty = selectionLineBaseQty(product, row);
    if (!(qty > 0)) continue;
    // Semi bag lines are already base units; ingredients keep pack_id so server × qty_base (Pack 500 g).
    const byBag = orderLineOrdersByBag(product);
    lines.push({
      product_id: product.id,
      pack_id: byBag ? null : row.packId,
      qty,
    });
  }
  return lines;
}

/** Selected warehouse, else Prep Kitchen (pre-order default before the place dialog). */
export function orderPdfWarehouseOf<T extends { id?: string; kind?: string }>(
  warehouses: T[],
  warehouseId?: string | null,
): T | undefined {
  const selected = warehouseId ? warehouses.find((row) => row.id === warehouseId) : undefined;
  if (selected) return selected;
  return warehouses.find((row) => row.kind === "prep_kitchen");
}

export function orderPdfWarehouseFields(
  warehouse?: Pick<OrderWarehouse, "name" | "address" | "phone"> | null,
): Pick<OrderPdfInput, "warehouseName" | "warehouseAddress" | "warehousePhone"> {
  if (!warehouse) return {};
  return {
    warehouseName: warehouse.name,
    warehouseAddress: warehouse.address ?? "",
    warehousePhone: warehouse.phone ?? "",
  };
}

/** PDF of yellow (qty>0) supplier rows. Revision is unused on the cook-facing file. */
export function supplierPrintPdfInput(
  products: OrderProduct[],
  selection: SelectionMap,
  meta: {
    orderNo: string;
    supplierName: string;
    orderedAt?: string;
    warehouseName?: string;
    warehouseAddress?: string;
    warehousePhone?: string;
    comment?: string;
    kind?: OrderPdfKind;
  },
): OrderPdfInput | null {
  const marked = products.filter((product) => isProductMarked(product.id, selection));
  if (!marked.length) return null;
  const warehouse = orderPdfPrintWarehouse({
    kind: meta.kind,
    warehouseName: meta.warehouseName,
    warehouseAddress: meta.warehouseAddress,
    warehousePhone: meta.warehousePhone,
  });
  const lines = marked
    .map((product) => {
      const row = selection[product.id];
      const pack = packOf(product, row?.packId ?? null);
      const useMultiplier = orderLineOrdersByBag(product);
      const packs = parseQty(row?.qty);
      const loose = parseQty(row?.looseQty);
      const baseQty = selectionLineBaseQty(product, row);
      const packType = String(product.orderPackType || "pack").trim() || "pack";
      const looseWord = "pcs";
      let packLabel = pack?.label ?? "";
      if (useMultiplier) {
        const bits: string[] = [];
        if (packs > 0) bits.push(`${formatQty(packs)} ${packType}`);
        if (loose > 0) bits.push(`${formatQty(loose)} ${looseWord}`);
        packLabel = bits.join(" + ") || packLabel;
      }
      return {
        nameEn: product.nameEn,
        nameVn: product.nameVn,
        brand: product.brand ?? "",
        packLabel,
        packCode: orderPdfLineCode(pack?.code, product.productCode),
        unit: useMultiplier ? product.unit : pack ? orderPackUnit(pack, product.unit) : product.unit,
        qty: useMultiplier ? baseQty : parseQty(row?.qty),
      };
    })
    .sort(
      (a, b) =>
        compareCatalogNames(a.nameEn || "", b.nameEn || "", "en") ||
        compareCatalogNames(a.nameVn || "", b.nameVn || "", "vn"),
    );

  return {
    orderNo: meta.orderNo,
    revision: 0,
    orderedAt: vietnamIsoDate(meta.orderedAt || new Date()),
    supplierName: meta.supplierName,
    warehouseName: warehouse.warehouseName,
    warehouseAddress: warehouse.warehouseAddress,
    warehousePhone: warehouse.warehousePhone,
    kind: meta.kind,
    comment: meta.comment,
    lines,
  };
}

const PACK_CONTAINER = /^(box|pack|pcs|pc|btl|bottle|can|bag)\s+(.+)$/i;
const STOCK_UNIT = /^(kg|g|l|ml|pcs|pc)$/i;

function containerWord(value: string): string {
  const head = value.toLowerCase();
  if (head === "pc") return "pcs";
  if (head === "bottle") return "btl";
  return head;
}

function isPackWord(value: string): boolean {
  return /^(box|pack|pcs|pc|btl|bottle|can|bag|gói)$/i.test(value.trim());
}

function isStockUnit(value: string): boolean {
  return STOCK_UNIT.test(value.trim());
}

/** box/pack/kg/l/pcs — never a numeric pack SKU or the first word of «1 kg». */
function isQtyUnit(value: string): boolean {
  const text = value.trim();
  return Boolean(text) && (isPackWord(text) || isStockUnit(text));
}

function normalizeQtyUnit(value: string): string {
  const text = value.trim();
  if (/^pc$/i.test(text)) return "pcs";
  if (/^bottle$/i.test(text)) return "btl";
  return text.toLowerCase();
}

/** Trailing stock unit in a pack label (`1 kg`, `500 g`, `24 pcs`). */
function stockUnitFromLabel(label: string): string {
  const normalized = (label || "").replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  const match = PACK_CONTAINER.exec(normalized);
  const rest = match?.[2] ?? normalized;
  const found = rest.match(/\b(kg|g|ml|l|pcs|pc)\b/i);
  return found ? normalizeQtyUnit(found[1]) : "";
}

function compactQty(value: number): string {
  const rounded = Math.round(value * 1e6) / 1e6;
  return String(rounded);
}

/** Staff-style caption under ORDER qty: `1 pack = 24 pcs`. */
export function orderPackCaption(pack: { label: string; unit: string; qty_base: number }): string | null {
  const label = pack.label.replace(/\s+/g, " ").trim();
  if (/^1\s+\S+\s*=/.test(label)) return label;
  const match = PACK_CONTAINER.exec(label);
  if (match) return `1 ${containerWord(match[1])} = ${match[2].trim()}`;
  const unit = isQtyUnit(pack.unit) ? normalizeQtyUnit(pack.unit) : stockUnitFromLabel(label);
  if (pack.qty_base > 0 && unit) {
    const compact = label.toLowerCase().replace(/\s+/g, "");
    if (Math.abs(pack.qty_base - 1) < 1e-9 && compact === `1${unit}`) return null;
    return `1 pack = ${compactQty(pack.qty_base)} ${unit}`;
  }
  return label || null;
}

/**
 * Qty-field / Ordered suffix. Same rule as PDF `erp_order_pdf_qty_unit`:
 * container word from the pack name (box/pack), else the stock unit (kg, l, pcs).
 * Never the pack SKU or the leading number of «1 kg».
 */
export function orderPackUnit(pack: { label: string; unit: string }, productUnit: string): string {
  const label = pack.label.replace(/\s+/g, " ").trim();
  const match = PACK_CONTAINER.exec(label);
  if (match) return containerWord(match[1]);
  const packUnit = (pack.unit || "").trim();
  if (isQtyUnit(packUnit)) return normalizeQtyUnit(packUnit);
  const product = (productUnit || "").trim();
  if (isQtyUnit(product)) return normalizeQtyUnit(product);
  return stockUnitFromLabel(label);
}

export type OrderLineQtyView = {
  orderedQty: number;
  packQty?: number | null;
  packQtyBase?: number | null;
  qtyBase?: number | null;
  packLabel?: string | null;
  unit: string;
  baseUnit?: string | null;
};

export type OrderLineQtyField = "ordered" | "base";

function packCoef(line: OrderLineQtyView): number | null {
  const value = Number(line.packQtyBase ?? line.qtyBase);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Product unit (kg, l), never the pack word box/pack and never a pack SKU. */
export function orderLineBaseUnit(line: OrderLineQtyView): string {
  const explicit = String(line.baseUnit ?? "").trim();
  if (explicit && isStockUnit(explicit)) return normalizeQtyUnit(explicit);
  const unit = String(line.unit ?? "").trim();
  if (unit && isStockUnit(unit)) return normalizeQtyUnit(unit);
  return stockUnitFromLabel(line.packLabel || "");
}

/** Ordered stays packs. Accepted / posted / remaining stay kg, l, … */
export function orderLineDisplayCount(baseQty: number, line: OrderLineQtyView, field: OrderLineQtyField = "base"): number {
  if (field === "ordered") {
    if (line.packQty != null && Number(line.packQty) > 0) return Number(line.packQty);
    const coef = packCoef(line);
    if (coef) return Math.round((baseQty / coef) * 1e6) / 1e6;
  }
  return baseQty;
}

export function orderLineDisplayUnit(line: OrderLineQtyView, field: OrderLineQtyField = "base"): string {
  if (field === "ordered" && packCoef(line)) {
    return orderPackUnit({ label: line.packLabel || "", unit: line.unit || "" }, orderLineBaseUnit(line));
  }
  return orderLineBaseUnit(line);
}

export function formatOrderLineQty(baseQty: number, line: OrderLineQtyView, field: OrderLineQtyField = "base"): string {
  try {
    return `${formatQty(orderLineDisplayCount(baseQty, line, field))} ${orderLineDisplayUnit(line, field)}`.trim();
  } catch {
    return formatQty(baseQty);
  }
}

/** Extra line under ordered packs: `= 40 kg` when one box is not 1 base unit. */
export function formatOrderLineBaseHint(line: OrderLineQtyView): string | null {
  const coef = packCoef(line);
  if (!coef || Math.abs(coef - 1) < 1e-9) return null;
  if (line.packQty == null || Number(line.packQty) <= 0) return null;
  const unit = orderLineBaseUnit(line);
  return `= ${formatQty(line.orderedQty)}${unit ? ` ${unit}` : ""}`;
}

export function productDetailLine(input: {
  brand?: string | null;
  supplierName?: string | null;
  showSupplier: boolean;
  packCode?: string | null;
}): string {
  return [
    input.brand?.trim() || null,
    input.showSupplier ? input.supplierName?.trim() || null : null,
    input.packCode?.trim() ? `#${input.packCode.trim()}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
