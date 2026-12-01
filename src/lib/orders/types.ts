/** Shared DTOs for the employee /orders app and ERP purchasing screens. */

export type OrderStatus = "draft" | "ordered" | "partial" | "received" | "closed";
export type ReceiptDocStatus = "draft" | "posted" | "cancelled" | "clarify";
export type DiscrepancyKind = "none" | "short" | "over" | "substitute" | "other";

/** Frozen catalog names on an order/PDF line. Agent 1 PDF uses the same fields. */
export type OrderLineSnapshot = {
  id?: string;
  product_id: string;
  pack_id: string | null;
  nameEn: string;
  nameVn: string;
  brand: string | null;
  packLabel: string;
  unit: string;
  qty: number;
  qtyBase?: number | null;
  packQty?: number | null;
  packQtyBase?: number | null;
  /** Product accounting unit (kg, l, …), not the pack word box/pack. */
  baseUnit?: string | null;
  unitPrice?: number | null;
};

export type OrderSupplier = {
  id: string;
  name: string;
  code: string;
  zaloUrl: string | null;
  productCount: number;
  draftLineCount: number;
};

export type OrderWarehouse = {
  id: string;
  name: string;
  kind: string;
  isDefault?: boolean;
  address?: string | null;
  phone?: string | null;
};

export type OrderCategory = {
  id: string;
  name: string;
};

export type OrderProductPack = {
  id: string;
  pack_id: string;
  label: string;
  /** Optional Vietnamese catalog name. Empty → show English `label`. */
  nameVn?: string | null;
  unit: string;
  qty_base: number;
  is_default: boolean;
  /** Supplier SKU for this pack; optional, ignored by older clients. */
  code?: string | null;
  supplierId?: string | null;
};

export type OrderProduct = {
  id: string;
  nameEn: string;
  nameVn: string;
  brand: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryNameVn?: string | null;
  unit: string;
  /** ERP product type: ingredient | semi_finished | … */
  type?: string | null;
  itemNo: string | null;
  /** ERP `product_code` only — not Staff itemNo. PDF SKU fallback when pack.code is empty. */
  productCode?: string | null;
  supplierId: string | null;
  sort: number;
  hidden?: boolean;
  /** Accountable Item from ERP (`staff_listed`). */
  accountable?: boolean;
  /**
   * Structured ERP packing. On supplier Orders only semi-finished uses bag qty
   * (pcs/bag). Ingredients always order/print by `packs` фасовка (Pack 500 g…).
   */
  orderPackType?: string | null;
  orderPackContentQty?: number | null;
  orderPackContentUnit?: string | null;
  /** Supplier фасовка from erp_product_packs — source of truth for order PDF qty. */
  packs: OrderProductPack[];
};

export type OrderCatalogPayload = {
  products: OrderProduct[];
  suppliers: OrderSupplier[];
  warehouses: OrderWarehouse[];
  defaultWarehouseId: string | null;
};

export type DraftLine = {
  product_id: string;
  pack_id: string | null;
  qty: number;
};

export type OrderDraft = {
  id: string;
  supplierId: string;
  orderNo: string | null;
  status: OrderStatus;
  warehouseId: string | null;
  comment: string | null;
  expectedDelivery: string | null;
  revision: number;
  placedAt: string | null;
  pdfUrl: string | null;
  pdfRevision: number | null;
  lines: DraftLine[];
};

export type OrderLineDetail = OrderLineSnapshot & {
  orderedQty: number;
  acceptedQty: number;
  postedQty: number;
  remainingQty: number;
};

export type OrderPhoto = {
  id?: string;
  url?: string;
  fileName: string;
  mimeType: string;
  dataUrl?: string;
};

export type OrderReceiptLine = {
  orderLineId: string | null;
  product_id: string;
  nameEn: string;
  nameVn: string;
  packLabel: string;
  unit: string;
  baseUnit?: string | null;
  packQty?: number | null;
  packQtyBase?: number | null;
  orderedQty: number;
  actualQty: number;
  discrepancyKind: DiscrepancyKind;
  discrepancyNote: string | null;
};

export type OrderReceipt = {
  id: string;
  docNo: string;
  status: ReceiptDocStatus;
  createdAt: string | null;
  createdBy: string | null;
  createdByName: string | null;
  comment: string | null;
  clarifyReason: string | null;
  lines: OrderReceiptLine[];
  photos: OrderPhoto[];
};

export type OrderHistoryEvent = {
  at: string;
  by: string | null;
  byName: string | null;
  type: string;
  text: string;
};

export type SupplierOrder = {
  id: string;
  docNo: string;
  status: OrderStatus;
  supplierId: string;
  supplierName: string;
  zaloUrl: string | null;
  warehouseId: string | null;
  warehouseName: string | null;
  createdAt: string | null;
  createdBy: string | null;
  createdByName: string | null;
  placedAt: string | null;
  placedBy: string | null;
  placedByName: string | null;
  receivedAt: string | null;
  receivedBy: string | null;
  receivedByName: string | null;
  expectedDelivery: string | null;
  comment: string | null;
  revision: number;
  pdfUrl: string | null;
  clarifyReason: string | null;
  lines: OrderLineDetail[];
  receipts: OrderReceipt[];
  history: OrderHistoryEvent[];
};

export type OrderListQuery = {
  supplierId?: string;
  status?: OrderStatus | "";
  q?: string;
};

export type ReceiveLineInput = {
  orderLineId: string;
  product_id: string;
  pack_id: string | null;
  actualQty: number;
  discrepancyKind: DiscrepancyKind;
  discrepancyNote: string | null;
};

export type ReceiveInput = {
  idempotencyKey: string;
  comment: string;
  lines: ReceiveLineInput[];
  photos: OrderPhoto[];
};

export type PdfResult = {
  pdfUrl: string | null;
  revision: number;
  blob?: Blob | null;
};

export type SessionInfo = {
  email: string;
  erpAdmin: boolean;
  public: boolean;
  name: string | null;
};

export type SuppliersPayload = {
  suppliers: OrderSupplier[];
  warehouses: OrderWarehouse[];
  defaultWarehouseId: string | null;
};

export type SupplierProductsPayload = {
  supplier: OrderSupplier | null;
  products: OrderProduct[];
  categories: OrderCategory[];
};
