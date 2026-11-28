"use client";

import {
  contentQtyInBaseUnit,
  formatOrderPackagingLine,
  formatOrderPackTotal,
  localizePackType,
  orderPackTotalContent,
  parseOrderPackaging,
} from "@/lib/erp/orderPackaging";
import { productDisplayName } from "@/lib/erp/productName";
import {
  defaultPackId,
  isMarkedQty,
  orderPackDisplayName,
  orderPackUnit,
  packOf,
  productDetailLine,
  type SelectionRow,
} from "@/lib/orders/orderList";
import { parseQty } from "@/lib/orders/qty";
import type { OrderProduct } from "@/lib/orders/types";
import { QtyField } from "./QtyField";
import { useOrders } from "./OrdersShell";

type Props = {
  product: OrderProduct;
  row?: SelectionRow;
  supplierName?: string | null;
  showSupplier: boolean;
  qtyLabel: string;
  packLabel: string;
  onQty: (qty: string) => void;
  onLooseQty?: (qty: string) => void;
  onPack: (packId: string) => void;
};

function fmtAmount(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function OrderProductCard({
  product,
  row,
  supplierName,
  showSupplier,
  qtyLabel,
  packLabel,
  onQty,
  onLooseQty,
  onPack,
}: Props) {
  const { lang, t } = useOrders();
  const current = row ?? { packId: defaultPackId(product), qty: "", looseQty: "" };
  const pack = packOf(product, current.packId);
  const marked = isMarkedQty(current.qty) || isMarkedQty(current.looseQty);
  const details = productDetailLine({
    brand: product.brand,
    supplierName,
    showSupplier,
    packCode: pack?.code,
  });
  const isSemi = product.type === "semi_finished";
  const packCount = parseQty(current.qty);
  const looseCount = parseQty(current.looseQty);

  // Semi-finished: order_pack_* (e.g. 1 bag = 20 pcs).
  // Ingredients: purchase фасовка qty_base (e.g. Pack 500 g → 0.5 kg) — never order_pack override.
  const cardPack = parseOrderPackaging({
    order_pack_type: product.orderPackType,
    order_pack_content_qty: product.orderPackContentQty ?? null,
    order_pack_content_unit: product.orderPackContentUnit || product.unit,
  });
  const purchaseQtyBase = pack && pack.qty_base > 0 ? pack.qty_base : null;
  const semiContentQty = isSemi
    ? contentQtyInBaseUnit(
        cardPack.contentQty,
        cardPack.contentUnit || product.unit,
        product.unit,
      )
    : null;
  const contentQty = isSemi ? semiContentQty : purchaseQtyBase;
  const hasCardMultiplier = contentQty != null && contentQty > 0;
  const cardUnit = isSemi
    ? cardPack.contentUnit || product.unit
    : product.unit;
  const dualInputs = hasCardMultiplier && typeof onLooseQty === "function";
  const cardTotal = hasCardMultiplier
    ? orderPackTotalContent(packCount, contentQty, looseCount)
    : null;

  const packWord = localizePackType(
    (isSemi ? cardPack.type : null) || pack?.label?.split(/\s+/)[0] || cardPack.type || "pack",
    lang,
  );
  const looseUnitLabel = isSemi ? t("prep_stock_pcs") : cardUnit || product.unit;

  const packingLine = hasCardMultiplier
    ? `${t("order_packing_label")}: 1 ${packWord} = ${fmtAmount(contentQty!)} ${cardUnit}`
    : isSemi
      ? formatOrderPackagingLine(
          { ...cardPack, type: packWord },
          { packing: t("order_packing_label"), per: "/" },
        )
      : null;

  const erpTotal =
    isSemi && packingLine && cardTotal != null
      ? formatOrderPackTotal(packCount, contentQty, cardUnit || "pcs", {
          packs: t("order_packing_packs"),
          total: t("order_packing_total"),
        }, looseCount)
      : null;

  const unit = hasCardMultiplier
    ? packWord
    : isSemi
      ? packWord || (pack ? orderPackUnit(pack, product.unit) : product.unit)
      : pack
        ? orderPackUnit(pack, product.unit)
        : product.unit;

  const totalLine =
    cardTotal != null
      ? `${t("order_packing_total")}: ${fmtAmount(cardTotal)} ${cardUnit}`
      : null;

  return (
    <div className={`orders-card ${marked ? "marked" : ""}`}>
      <div className="orders-name">{productDisplayName({ locale: lang, nameEn: product.nameEn, nameVn: product.nameVn })}</div>
      {details ? <div className="orders-meta">{details}</div> : null}
      {packingLine ? <div className="orders-packHint orders-packHintStrong">{packingLine}</div> : null}
      {product.packs.length > 1 && (!hasCardMultiplier || !isSemi) ? (
        <div className="orders-field" style={{ margin: "8px 0" }}>
          <label>{packLabel}</label>
          <select className="orders-select" value={current.packId ?? ""} onChange={(event) => onPack(event.target.value)}>
            {product.packs.map((item) => {
              const name = orderPackDisplayName(item, lang);
              return (
                <option key={item.pack_id} value={item.pack_id}>
                  {item.code ? `${name} · ${item.code}` : name}
                </option>
              );
            })}
          </select>
        </div>
      ) : null}
      {dualInputs ? (
        <>
          <QtyField label={t("order_packing_packs")} unit={packWord} value={current.qty} onChange={onQty} />
          <QtyField
            label={isSemi ? t("prep_stock_pcs") : t("order_packing_loose", { unit: cardUnit || "kg" })}
            unit={looseUnitLabel}
            value={current.looseQty ?? ""}
            onChange={onLooseQty}
          />
        </>
      ) : (
        <QtyField
          label={hasCardMultiplier ? t("order_packing_packs") : qtyLabel}
          unit={unit}
          value={current.qty}
          onChange={onQty}
        />
      )}
      {erpTotal ? <div className="orders-packHint">{erpTotal}</div> : null}
      {totalLine ? <div className="orders-packHint orders-packHintStrong">{totalLine}</div> : null}
    </div>
  );
}
