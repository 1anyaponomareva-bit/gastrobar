"use client";

import {
  formatOrderPackagingLine,
  localizePackType,
  parseOrderPackaging,
} from "@/lib/erp/orderPackaging";
import { productDisplayName } from "@/lib/erp/productName";
import {
  defaultPackId,
  isMarkedQty,
  orderLineContents,
  orderLineOrdersByBag,
  orderPackDisplayName,
  orderPackUnit,
  packOf,
  productDetailLine,
  selectionLineBaseQty,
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

  // Hotdog: order/print by Pack (500 g); bag 5 kg is info only (Prep Stock still uses bag).
  const cardPack = parseOrderPackaging({
    order_pack_type: product.orderPackType,
    order_pack_content_qty: product.orderPackContentQty ?? null,
    order_pack_content_unit: product.orderPackContentUnit || product.unit,
  });
  const { bag, piece, piecesPerBag } = orderLineContents(product, current.packId);
  const ordersByBag = orderLineOrdersByBag(product);
  const hasBagInfo = bag != null && bag > 0;
  const purchaseQtyBase = pack && pack.qty_base > 0 ? pack.qty_base : null;
  const baseUnit = product.unit;
  const dualInputs = ordersByBag && typeof onLooseQty === "function";
  const packWord = localizePackType(cardPack.type || "pack", lang);
  const pieceLabel = t("prep_stock_pcs");
  const pcsShort = t("prep_stock_pcs_short");
  const packName = pack ? orderPackDisplayName(pack, lang) : "";

  const bagTotal = ordersByBag ? selectionLineBaseQty(product, current) : null;
  const singleTotal =
    !ordersByBag && purchaseQtyBase != null && packCount > 0
      ? Math.round(packCount * purchaseQtyBase * 1000) / 1000
      : null;
  const cardTotal = bagTotal != null && bagTotal > 0 ? bagTotal : singleTotal;

  let packingLine: string | null = null;
  if (!isSemi && hasBagInfo && piece != null && piecesPerBag != null && packName) {
    packingLine = `${t("order_packing_label")}: ${packName} = ${fmtAmount(piece)} ${baseUnit} · 1 ${packWord} = ${fmtAmount(piecesPerBag)} × ${packName} = ${fmtAmount(bag!)} ${baseUnit}`;
  } else if (!isSemi && piece != null && packName) {
    packingLine = `${t("order_packing_label")}: ${packName} = ${fmtAmount(piece)} ${baseUnit}`;
  } else if (ordersByBag) {
    packingLine = formatOrderPackagingLine(
      { ...cardPack, type: packWord },
      { packing: t("order_packing_label"), per: "/" },
    );
  }

  const unit = ordersByBag ? packWord : pack ? orderPackUnit(pack, product.unit) : product.unit;

  const totalLine =
    cardTotal != null && cardTotal > 0
      ? `${t("order_packing_total")}: ${fmtAmount(cardTotal)} ${baseUnit}`
      : null;

  return (
    <div className={`orders-card ${marked ? "marked" : ""}`}>
      <div className="orders-name">{productDisplayName({ locale: lang, nameEn: product.nameEn, nameVn: product.nameVn })}</div>
      {details ? <div className="orders-meta">{details}</div> : null}
      {packingLine ? <div className="orders-packHint orders-packHintStrong">{packingLine}</div> : null}
      {product.packs.length > 1 && !isSemi ? (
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
            label={pieceLabel}
            unit={t("prep_stock_pcs_short")}
            value={current.looseQty ?? ""}
            onChange={onLooseQty}
          />
        </>
      ) : (
        <QtyField
          label={ordersByBag ? t("order_packing_packs") : qtyLabel}
          unit={unit}
          value={current.qty}
          onChange={onQty}
        />
      )}
      {totalLine ? <div className="orders-packHint orders-packHintStrong">{totalLine}</div> : null}
    </div>
  );
}
