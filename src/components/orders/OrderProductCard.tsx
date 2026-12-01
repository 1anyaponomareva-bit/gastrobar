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
  orderLineOrdersByBag,
  orderPackDisplayName,
  orderPackUnit,
  packOf,
  productDetailLine,
  type SelectionRow,
} from "@/lib/orders/orderList";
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
  const ordersByBag = orderLineOrdersByBag(product);
  const dualInputs = ordersByBag && typeof onLooseQty === "function";

  const cardPack = parseOrderPackaging({
    order_pack_type: product.orderPackType,
    order_pack_content_qty: product.orderPackContentQty ?? null,
    order_pack_content_unit: product.orderPackContentUnit || product.unit,
  });
  const packWord = localizePackType(cardPack.type || "pack", lang);
  const packName = pack ? orderPackDisplayName(pack, lang) : "";

  // Supplier Order List: only the фасовка name — no kg formulas / bag math (cook enters pack count).
  let packingLine: string | null = null;
  if (isSemi && ordersByBag) {
    packingLine = formatOrderPackagingLine(
      { ...cardPack, type: packWord },
      { packing: t("order_packing_label"), per: "/" },
    );
  } else if (packName) {
    packingLine = `${t("order_packing_label")}: ${packName}`;
  }

  const unit = ordersByBag ? packWord : pack ? orderPackUnit(pack, product.unit) : product.unit;
  const qtyFieldLabel = ordersByBag || pack ? t("order_packing_packs") : qtyLabel;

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
            label={t("prep_stock_pcs")}
            unit={t("prep_stock_pcs_short")}
            value={current.looseQty ?? ""}
            onChange={onLooseQty}
          />
        </>
      ) : (
        <QtyField label={qtyFieldLabel} unit={unit} value={current.qty} onChange={onQty} />
      )}
    </div>
  );
}
