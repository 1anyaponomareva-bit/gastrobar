"use client";

import { useEffect, useMemo, useState } from "react";
import { liveCatalogName } from "@/lib/erp/costing";
import { initialWarehouses } from "@/lib/erp/docDefaults";
import { vietnamNowTime } from "@/lib/orders/datetime";
import {
  allocateCostShares,
  allocateOutputCosts,
  processingWasteSummary,
  sharesSumOk,
  type ProcessingCostAllocMode,
} from "@/lib/erp/processingCost";
import {
  PROCESSING_LIST_PATH,
  PROCESSING_NEW_HREF,
  ensureProcessingOutputs,
  isInputLine,
  processingComposition,
  processingDocPath,
  splitProcessingLines,
  syncProductionHeader,
} from "@/lib/erp/processing";
import type { ErpDocument, ErpDocumentLine, ErpState } from "@/lib/erp/types";
import { StatusBadge } from "./docs";
import { useErpRouter } from "./erpHref";
import { useErp } from "./ErpShell";
import { MenuMobileNav, MENU_HREFS } from "./menuNav";
import {
  dateTimeText,
  Empty,
  errorText,
  Field,
  loadingText,
  NavLink,
  productById,
  ProductPicker,
  qtyText,
  QtyInput,
  savingText,
  stockQty,
  T,
  today,
  typeLabel,
  unitOf,
  useDirtyGuard,
  vnd,
  WarehouseSelect,
} from "./ui";
import "./processing.css";

const LIST_HREF = PROCESSING_LIST_PATH;
const OUTPUT_TYPES = ["ingredient", "semi_finished", "finished"] as const;
const INPUT_TYPES = ["ingredient", "semi_finished", "packaging", "consumable", "finished"] as const;

type SavedDoc = { id: string; document?: ErpDocument | null };

const nowTime = () => vietnamNowTime();
const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : null);

function emptyOutput(): ErpDocumentLine {
  return { product_id: "", qty: 0, planned_qty: null, line_kind: "output", cost_share_pct: 100 };
}

function defaultDoc(state: ErpState, email: string): ErpDocument {
  const warehouses = initialWarehouses("production", state.warehouses, null);
  return {
    doc_type: "production",
    doc_date: today(),
    doc_time: nowTime(),
    warehouse_id: warehouses.warehouse_id,
    target_warehouse_id: warehouses.target_warehouse_id,
    responsible: email,
    client_key: newKey(),
    cost_alloc_mode: "mass",
    waste_qty: null,
    waste_reason: null,
    lines: [emptyOutput()],
  };
}

function applyTechCard(state: ErpState, doc: ErpDocument, outputId: string | null, qty: number | null): ErpDocument {
  const { outputs } = splitProcessingLines(doc.lines);
  const extras = doc.lines.filter((line) => isInputLine(line) && line.planned_qty == null);
  const composition = processingComposition({
    recipes: state.recipes,
    dishes: state.dishes,
    outputId,
    outputQty: qty,
  });
  const nextOutputs =
    outputs.length > 0
      ? outputs.map((line, index) =>
          index === 0
            ? {
                ...line,
                product_id: outputId || "",
                qty: qty ?? 0,
                planned_qty: qty,
                line_kind: "output" as const,
              }
            : line,
        )
      : [
          {
            product_id: outputId || "",
            qty: qty ?? 0,
            planned_qty: qty,
            line_kind: "output" as const,
            cost_share_pct: 100,
          },
        ];
  return syncProductionHeader(
    {
      ...doc,
      recipe_id: composition.recipeId,
      lines: [...composition.lines, ...extras, ...nextOutputs],
    },
    (id) => unitOf(state, id),
  );
}

function copyOf(state: ErpState, base: ErpDocument, source: ErpDocument): ErpDocument {
  const lines = ensureProcessingOutputs({
    ...source,
    lines: (source.lines ?? []).map((line) => ({
      product_id: line.product_id,
      qty: line.qty,
      planned_qty: line.planned_qty ?? null,
      line_kind: line.line_kind ?? "input",
      cost_share_pct: line.cost_share_pct ?? null,
    })),
  });
  return syncProductionHeader(
    {
      ...base,
      warehouse_id: source.warehouse_id ?? base.warehouse_id,
      target_warehouse_id: source.target_warehouse_id ?? base.target_warehouse_id,
      comment: source.comment ?? null,
      recipe_id: source.recipe_id ?? null,
      cost_alloc_mode: source.cost_alloc_mode === "manual" ? "manual" : "mass",
      waste_qty: source.waste_qty ?? null,
      waste_reason: source.waste_reason ?? null,
      lines,
    },
    (id) => unitOf(state, id),
  );
}

async function fetchDoc(id: string): Promise<ErpDocument> {
  const response = await fetch(`/api/erp/documents/${id}`, { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "server");
  return data.document as ErpDocument;
}

function formatKg(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (Math.abs(value) >= 1) return `${qtyText(value, "kg")}`;
  return `${qtyText(value * 1000, "g")}`;
}

export function ProcessingEditor({ id }: { id: string }) {
  const { state, act, busy, email } = useErp();
  const router = useErpRouter();
  const [doc, setDoc] = useState<ErpDocument | null>(null);
  const [baseline, setBaseline] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadSaved = (saved: ErpDocument) => {
    const next = syncProductionHeader(
      { ...saved, lines: ensureProcessingOutputs(saved) },
      (productId) => (state ? unitOf(state, productId) : null),
    );
    setDoc(next);
    setBaseline(JSON.stringify(next));
  };

  useEffect(() => {
    if (!state) return;
    const params = new URLSearchParams(window.location.search);
    if (id === "new") {
      let initial = defaultDoc(state, email);
      const recipeId = params.get("recipe");
      const recipe = recipeId ? state.recipes.find((r) => r.id === recipeId) : null;
      if (recipe) initial = applyTechCard(state, initial, recipe.product_id, recipe.yield_qty);
      const productId = params.get("product");
      if (productId && !recipe) {
        const product = productById(state, productId);
        if (product) initial = applyTechCard(state, initial, product.id, product.base_unit === "pcs" ? 1 : null);
      }
      const copy = params.get("copy");
      if (copy) {
        fetchDoc(copy)
          .then((source) => {
            loadSaved(copyOf(state, initial, source));
          })
          .catch((error: Error) => setLoadError(errorText(error.message)));
        return;
      }
      loadSaved(initial);
      return;
    }
    fetchDoc(id)
      .then((saved) => {
        if (saved.doc_type !== "production") {
          router.replace(`/erp/documents/${id}`);
          return;
        }
        loadSaved(saved);
      })
      .catch((error: Error) => setLoadError(errorText(error.message)));
    // Only on first render: later data reloads must not reset the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, Boolean(state)]);

  const editable = !doc?.status || doc.status === "draft";
  const dirty = Boolean(doc) && editable && JSON.stringify(doc) !== baseline;
  useDirtyGuard(dirty);

  const { inputs, outputs } = useMemo(() => splitProcessingLines(doc?.lines), [doc?.lines]);
  const allocMode: ProcessingCostAllocMode = doc?.cost_alloc_mode === "manual" ? "manual" : "mass";

  const composition = useMemo(() => {
    if (!state || !doc) return null;
    const primary = outputs.find((line) => line.product_id) ?? null;
    return processingComposition({
      recipes: state.recipes,
      dishes: state.dishes,
      outputId: primary?.product_id,
      outputQty: primary?.qty && primary.qty > 0 ? primary.qty : null,
    });
  }, [state, doc, outputs]);

  const waste = useMemo(() => {
    if (!state || !doc) return null;
    return processingWasteSummary(
      inputs.map((line) => ({ qty: line.qty, unit: unitOf(state, line.product_id) })),
      outputs.map((line) => ({ qty: line.qty, unit: unitOf(state, line.product_id) })),
    );
  }, [state, doc, inputs, outputs]);

  const previewShares = useMemo(() => {
    if (!state) return outputs.map(() => 0);
    return allocateCostShares(
      outputs.map((line) => ({
        qty: line.qty,
        unit: unitOf(state, line.product_id),
        cost_share_pct: line.cost_share_pct,
      })),
      allocMode,
    );
  }, [state, outputs, allocMode]);

  const estimatedInputCost = useMemo(() => {
    if (!state || !doc) return null;
    let total = 0;
    let known = true;
    for (const line of inputs) {
      if (!(line.product_id && line.qty > 0)) continue;
      const product = productById(state, line.product_id);
      const unit = product?.est_unit_cost;
      if (unit == null) {
        known = false;
        continue;
      }
      total += unit * line.qty;
    }
    return known ? total : null;
  }, [state, doc, inputs]);

  const previewCosts = useMemo(
    () =>
      allocateOutputCosts(
        estimatedInputCost,
        estimatedInputCost != null,
        outputs.map((line, index) => ({
          qty: line.qty,
          cost_share_pct: allocMode === "manual" ? Number(line.cost_share_pct) || 0 : previewShares[index] ?? 0,
        })),
      ),
    [estimatedInputCost, outputs, allocMode, previewShares],
  );

  if (loadError) {
    return (
      <Empty
        kind="error"
        title={T("Не удалось открыть переработку", "Could not open processing", "Không mở được chế biến")}
        text={loadError}
        action={
          <NavLink href={LIST_HREF} className="erpBtn">
            {T("К переработкам", "Back to processing", "Về chế biến")}
          </NavLink>
        }
      />
    );
  }
  if (!state || !doc) return <div className="erpLoading">{loadingText()}</div>;

  const patchDoc = (update: (prev: ErpDocument) => ErpDocument) => {
    setDoc((prev) => {
      if (!prev) return prev;
      return syncProductionHeader(update(prev), (productId) => unitOf(state, productId));
    });
  };

  const set = <K extends keyof ErpDocument>(key: K, value: ErpDocument[K]) =>
    patchDoc((prev) => ({ ...prev, [key]: value }));

  const setInputs = (update: (lines: ErpDocumentLine[]) => ErpDocumentLine[]) =>
    patchDoc((prev) => {
      const split = splitProcessingLines(prev.lines);
      return { ...prev, lines: [...update(split.inputs), ...split.outputs] };
    });

  const setOutputs = (update: (lines: ErpDocumentLine[]) => ErpDocumentLine[]) =>
    patchDoc((prev) => {
      const split = splitProcessingLines(prev.lines);
      return { ...prev, lines: [...split.inputs, ...update(split.outputs)] };
    });

  const shortages = inputs
    .filter((line) => line.product_id && line.qty > 0)
    .map((line) => ({ line, available: stockQty(state, line.product_id, doc.warehouse_id) }))
    .filter(({ line, available }) => available < line.qty);

  const manualShares = outputs.map((line, index) =>
    allocMode === "manual" ? Number(line.cost_share_pct) || 0 : previewShares[index] ?? 0,
  );

  const problems: string[] = [];
  if (!doc.warehouse_id) problems.push(T("Выберите склад исходных продуктов", "Choose a source location", "Chọn kho nguyên liệu"));
  if (!doc.target_warehouse_id) problems.push(T("Выберите склад полученных продуктов", "Choose a result location", "Chọn kho thành phẩm"));
  if (!outputs.some((line) => line.product_id && line.qty > 0)) {
    problems.push(T("Добавьте хотя бы один полученный продукт", "Add at least one result product", "Thêm ít nhất một sản phẩm nhận"));
  }
  if (outputs.some((line) => line.product_id && !(line.qty > 0))) {
    problems.push(T("Укажите количество в каждой строке полученных продуктов", "Enter a quantity on every result line", "Nhập số lượng cho mỗi sản phẩm nhận"));
  }
  if (outputs.some((line) => line.qty < 0)) {
    problems.push(T("Количество не может быть отрицательным", "Quantity cannot be negative", "Số lượng không được âm"));
  }
  if (!inputs.some((line) => line.product_id && line.qty > 0)) {
    problems.push(T("Добавьте хотя бы один исходный продукт", "Add at least one source product", "Thêm ít nhất một nguyên liệu đầu"));
  }
  if (inputs.some((line) => line.product_id && !(line.qty > 0))) {
    problems.push(T("Укажите количество в каждой строке исходных продуктов", "Enter a quantity on every source line", "Nhập số lượng cho mỗi nguyên liệu"));
  }
  if (shortages.length) {
    problems.push(T("На складе не хватает части исходных продуктов", "Some source products are short", "Thiếu một số nguyên liệu đầu"));
  }
  if (allocMode === "manual" && outputs.filter((line) => line.product_id && line.qty > 0).length > 0 && !sharesSumOk(manualShares)) {
    problems.push(
      T(
        "Сумма долей себестоимости должна быть 100%",
        "Cost shares must add up to 100%",
        "Tổng tỷ lệ giá vốn phải bằng 100%",
      ),
    );
  }

  const showSaved = (saved: ErpDocument | null | undefined) => {
    if (!saved) return setBaseline(JSON.stringify(doc));
    if (!doc.id) window.history.replaceState(null, "", processingDocPath(saved.id!));
    loadSaved(saved);
  };

  const payload = () => {
    const synced = syncProductionHeader(doc, (productId) => unitOf(state, productId));
    const wasteQty = waste?.massComparable ? waste.wasteKg : synced.waste_qty;
    return {
      ...synced,
      waste_qty: wasteQty,
      lines: synced.lines.filter((line) => line.product_id),
    } as unknown as Record<string, unknown>;
  };

  const saveDraft = async (successText: string | false) => {
    const result = await act<SavedDoc>({ action: "saveDocument", document: payload() }, successText);
    if (result) showSaved(result.document);
  };

  const post = async () => {
    if (waste?.outputExceedsInput) {
      const ok = window.confirm(
        T(
          "Масса полученных продуктов больше исходных. Это нормально, если добавляли воду, специи или другие компоненты. Продолжить проведение?",
          "Result mass is greater than source mass. That is fine if water, spices or other inputs were added. Continue posting?",
          "Khối lượng thành phẩm lớn hơn nguyên liệu. Bình thường nếu thêm nước/gia vị. Tiếp tục ghi sổ?",
        ),
      );
      if (!ok) return;
    }
    const result = await act<SavedDoc>(
      { action: "postDocument", id: doc.id, document: dirty || !doc.id ? payload() : undefined },
      T("Переработка проведена", "Processing posted", "Đã ghi sổ chế biến"),
      { onFail: (data) => showSaved(data.document as ErpDocument | undefined) },
    );
    if (result) showSaved(result.document);
  };

  const cancelDoc = async () => {
    const reason = window.prompt(T("Причина отмены переработки", "Why is this processing cancelled?", "Lý do hủy chế biến"));
    if (!reason?.trim() || !doc.id) return;
    const result = await act<SavedDoc>({ action: "cancelDocument", id: doc.id, reason }, T("Переработка отменена", "Processing cancelled", "Đã hủy chế biến"));
    if (result?.document) loadSaved(result.document);
  };

  const remove = async () => {
    if (!doc.id || !window.confirm(T("Удалить черновик переработки?", "Delete this processing draft?", "Xóa bản nháp chế biến?"))) return;
    if (await act({ action: "deleteDraft", id: doc.id }, T("Черновик удалён", "Draft deleted", "Đã xóa bản nháp"))) {
      setBaseline(JSON.stringify(doc));
      router.push(LIST_HREF);
    }
  };

  const pickPrimaryOutput = (productId: string) => {
    const product = productById(state, productId);
    const current = outputs[0];
    const qty = current?.qty || (product?.base_unit === "pcs" ? 1 : composition?.yieldQty ?? null);
    // Reloading the tech card only when the primary (first) result changes — never wipe factual inputs for extra outputs.
    setDoc(applyTechCard(state, doc, productId || null, qty));
  };

  const title = doc.status
    ? `${T("Переработка", "Processing", "Chế biến")} ${doc.doc_no ?? ""}`
    : T("Новая переработка", "New processing", "Chế biến mới");

  const postedCostKnown = doc.cost_known !== false && doc.total_cost != null;

  return (
    <div className="erpMenu erpProc">
      <NavLink href={LIST_HREF} className="erpBack">
        ← {T("Переработки", "Processing", "Chế biến")}
      </NavLink>
      <div className="erpPageHead">
        <div>
          <h1>
            {title} {doc.status ? <StatusBadge status={doc.status} /> : null}
          </h1>
          <p className="erpSub">
            {T(
              "Одно списание исходных продуктов — несколько полученных результатов с распределением себестоимости.",
              "One write-off of source products — several results with cost allocation.",
              "Một lần trừ nguyên liệu — nhiều thành phẩm với phân bổ giá vốn.",
            )}
          </p>
        </div>
      </div>
      <MenuMobileNav active={MENU_HREFS.processing} />

      {doc.status === "cancelled" ? (
        <div className="erpNotice bad">
          {T("Документ отменён", "Cancelled", "Đã hủy")}: {doc.cancel_reason} · {doc.cancelled_by} · {dateTimeText(doc.cancelled_at)}
        </div>
      ) : null}

      <section className="erpCard">
        <div className="erpGrid two">
          <Field label={T("Дата и время", "Date and time", "Ngày và giờ")}>
            <div className="erpProcWhen">
              <input type="date" value={doc.doc_date ?? ""} disabled={!editable} onChange={(event) => set("doc_date", event.target.value)} />
              <input type="time" value={(doc.doc_time ?? "").slice(0, 5)} disabled={!editable} onChange={(event) => set("doc_time", event.target.value || null)} />
            </div>
          </Field>
          <Field label={T("Комментарий", "Comment", "Ghi chú")}>
            <input value={doc.comment ?? ""} disabled={!editable} onChange={(event) => set("comment", event.target.value)} />
          </Field>
          <Field
            label={T("Склад исходных продуктов *", "Source location *", "Kho nguyên liệu *")}
            hint={T("Отсюда спишутся исходные продукты", "Source products leave this location", "Nguyên liệu đầu sẽ trừ ở kho này")}
          >
            <WarehouseSelect warehouses={state.warehouses} value={doc.warehouse_id} disabled={!editable} onChange={(v) => set("warehouse_id", v || null)} />
          </Field>
          <Field
            label={T("Склад полученных продуктов *", "Result location *", "Kho thành phẩm *")}
            hint={T("Сюда поступят все результаты", "All results are received here", "Tất cả thành phẩm nhập vào kho này")}
          >
            <WarehouseSelect
              warehouses={state.warehouses}
              value={doc.target_warehouse_id}
              disabled={!editable}
              onChange={(v) => set("target_warehouse_id", v || null)}
            />
          </Field>
        </div>
      </section>

      <section className="erpCard">
        <div className="erpProcSectionHead">
          <h2>{T("Полученные продукты", "Result products", "Sản phẩm nhận")}</h2>
          {editable ? (
            <label className="erpProcAlloc">
              <span>{T("Распределение себестоимости", "Cost allocation", "Phân bổ giá vốn")}</span>
              <select
                value={allocMode}
                onChange={(event) => set("cost_alloc_mode", event.target.value === "manual" ? "manual" : "mass")}
              >
                <option value="mass">{T("По массе", "Mass-based", "Theo khối lượng")}</option>
                <option value="manual">{T("Вручную", "Manual", "Thủ công")}</option>
              </select>
            </label>
          ) : (
            <span className="erpMuted">
              {allocMode === "manual"
                ? T("Вручную", "Manual", "Thủ công")
                : T("По массе", "Mass-based", "Theo khối lượng")}
            </span>
          )}
        </div>
        <div className="erpTableWrap">
          <table className="erpTable stack erpProcOutTable">
            <thead>
              <tr>
                <th>{T("Продукт", "Product", "Sản phẩm")}</th>
                <th>{T("Тип", "Type", "Loại")}</th>
                <th>{T("Количество", "Quantity", "Số lượng")}</th>
                <th className="num">{T("Доля себестоимости", "Cost share", "Tỷ lệ giá vốn")}</th>
                <th className="num">{T("Себестоимость", "Cost", "Giá vốn")}</th>
                <th className="num">{T("За единицу", "Per unit", "Mỗi đơn vị")}</th>
                {editable ? <th /> : null}
              </tr>
            </thead>
            <tbody>
              {outputs.map((line, index) => {
                const product = productById(state, line.product_id);
                const unit = product?.base_unit ?? null;
                const share = allocMode === "manual" ? Number(line.cost_share_pct) || 0 : previewShares[index] ?? 0;
                const cost = previewCosts[index];
                const postedShare = line.cost_share_pct;
                const showShare = !editable && postedShare != null ? postedShare : share;
                const showCost =
                  !editable && line.cost_amount != null
                    ? { cost_amount: line.cost_amount, unit_cost: line.unit_cost }
                    : cost;
                return (
                  <tr key={line.id ?? `out-${index}`}>
                    <td className="main" style={{ minWidth: 220 }}>
                      {editable ? (
                        <ProductPicker
                          state={state}
                          value={line.product_id}
                          types={[...OUTPUT_TYPES]}
                          onChange={(productId) => {
                            if (index === 0) {
                              pickPrimaryOutput(productId);
                              return;
                            }
                            setOutputs((rows) =>
                              rows.map((item, i) => (i === index ? { ...item, product_id: productId, line_kind: "output" } : item)),
                            );
                          }}
                        />
                      ) : (
                        <span className="erpName">{liveCatalogName(state.products, line.product_id)}</span>
                      )}
                      {index === 0 && composition?.source === "recipe" ? (
                        <span className="erpCellSub">
                          {T("Состав из текущей карточки", "Composition from the current card", "Thành phần từ thẻ hiện tại")}
                        </span>
                      ) : index === 0 && composition?.source === "dish" ? (
                        <span className="erpCellSub">
                          {T("Состав из карточки блюда", "Composition from the dish card", "Thành phần từ thẻ món")}
                        </span>
                      ) : null}
                    </td>
                    <td data-label={T("Тип", "Type", "Loại")}>{product ? typeLabel(product.type) : "—"}</td>
                    <td className="edit" data-label={T("Количество", "Quantity", "Số lượng")}>
                      {editable && line.product_id ? (
                        <QtyInput
                          base={unit}
                          value={line.qty}
                          onChange={(qty) =>
                            setOutputs((rows) =>
                              rows.map((item, i) => (i === index ? { ...item, qty: qty ?? 0, line_kind: "output" } : item)),
                            )
                          }
                        />
                      ) : editable ? (
                        <span className="erpMuted">{T("сначала выберите продукт", "choose a product first", "chọn sản phẩm trước")}</span>
                      ) : (
                        qtyText(line.qty, unit)
                      )}
                    </td>
                    <td className="num edit" data-label={T("Доля себестоимости", "Cost share", "Tỷ lệ giá vốn")}>
                      {editable && allocMode === "manual" ? (
                        <span className="erpProcShare">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.01}
                            value={line.cost_share_pct ?? ""}
                            onChange={(event) => {
                              const value = event.target.value === "" ? null : Number(event.target.value);
                              setOutputs((rows) =>
                                rows.map((item, i) =>
                                  i === index ? { ...item, cost_share_pct: value, line_kind: "output" } : item,
                                ),
                              );
                            }}
                          />
                          <span>%</span>
                        </span>
                      ) : (
                        `${Math.round(showShare * 100) / 100}%`
                      )}
                    </td>
                    <td className="num" data-label={T("Себестоимость", "Cost", "Giá vốn")}>
                      {showCost.cost_amount == null ? "—" : vnd(showCost.cost_amount)}
                    </td>
                    <td className="num" data-label={T("За единицу", "Per unit", "Mỗi đơn vị")}>
                      {showCost.unit_cost == null ? "—" : `${vnd(showCost.unit_cost)} / ${unit ?? "—"}`}
                    </td>
                    {editable ? (
                      <td className="num">
                        {outputs.length > 1 ? (
                          <button
                            type="button"
                            className="erpIconBtn"
                            aria-label={T("Убрать строку", "Remove line", "Xóa dòng")}
                            onClick={() => setOutputs((rows) => rows.filter((_, i) => i !== index))}
                          >
                            ×
                          </button>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {editable ? (
          <div className="erpActions">
            <button type="button" className="erpBtn" onClick={() => setOutputs((rows) => [...rows, emptyOutput()])}>
              + {T("Добавить продукт", "Add product", "Thêm sản phẩm")}
            </button>
          </div>
        ) : null}
        <p className="erpHint">
          {T("Общая стоимость исходных (оценка)", "Estimated source cost", "Giá vốn nguyên liệu (ước tính)")}:{" "}
          <b>{estimatedInputCost == null ? T("неполная", "incomplete", "chưa đủ") : vnd(estimatedInputCost)}</b>
          {postedCostKnown ? ` · ${T("проведено", "posted", "đã ghi sổ")}: ${vnd(doc.total_cost)}` : ""}
        </p>
      </section>

      <section className="erpCard">
        <h2>{T("Исходные продукты", "Source products", "Nguyên liệu đầu")}</h2>
        <p className="erpHint">
          {T("Склад", "Location", "Kho")}: <b>{state.warehouses.find((w) => w.id === doc.warehouse_id)?.name ?? "—"}</b>
          {composition?.source
            ? ` · ${T("подставлено из карточки, количество можно поправить", "filled from the card; you can adjust quantities", "điền từ thẻ, có thể sửa số lượng")}`
            : ""}
        </p>
        <div className="erpTableWrap">
          <table className="erpTable stack">
            <thead>
              <tr>
                <th>{T("Продукт", "Product", "Sản phẩm")}</th>
                <th>{T("Тип", "Type", "Loại")}</th>
                <th className="num">{T("По карточке", "By card", "Theo thẻ")}</th>
                <th>{T("Количество", "Quantity", "Số lượng")}</th>
                <th className="num">{T("Есть на складе", "In stock", "Tồn kho")}</th>
                <th className="num">{T("Себестоимость списания", "Write-off cost", "Giá vốn xuất")}</th>
                {editable ? <th /> : null}
              </tr>
            </thead>
            <tbody>
              {inputs.map((line, index) => {
                const product = productById(state, line.product_id);
                const unit = unitOf(state, line.product_id);
                const available = stockQty(state, line.product_id, doc.warehouse_id);
                const short = Boolean(line.product_id && available < line.qty);
                const fromCard = line.planned_qty != null;
                const est =
                  !editable && line.cost_amount != null
                    ? line.cost_amount
                    : product?.est_unit_cost != null && line.qty > 0
                      ? product.est_unit_cost * line.qty
                      : null;
                return (
                  <tr key={line.id ?? `in-${index}`} className={short ? "short" : ""}>
                    <td className="main" style={{ minWidth: 220 }}>
                      {fromCard || !editable ? (
                        <span className="erpName">{liveCatalogName(state.products, line.product_id)}</span>
                      ) : (
                        <ProductPicker
                          state={state}
                          value={line.product_id}
                          types={[...INPUT_TYPES]}
                          onChange={(productId) =>
                            setInputs((lines) => lines.map((item, i) => (i === index ? { ...item, product_id: productId, line_kind: "input" } : item)))
                          }
                        />
                      )}
                      {short ? (
                        <span className="erpShort">
                          {T("Не хватает", "Short by", "Thiếu")} {qtyText(line.qty - available, unit)}
                        </span>
                      ) : null}
                    </td>
                    <td data-label={T("Тип", "Type", "Loại")}>{product ? typeLabel(product.type) : "—"}</td>
                    <td className="num" data-label={T("По карточке", "By card", "Theo thẻ")}>
                      {fromCard ? qtyText(line.planned_qty, unit) : T("добавлено", "added", "thêm")}
                    </td>
                    <td className="edit" data-label={T("Количество", "Quantity", "Số lượng")}>
                      {editable && line.product_id ? (
                        <QtyInput
                          base={unit}
                          value={line.qty}
                          defaultSmall={unit !== "pcs" && line.qty > 0 && line.qty < 1}
                          onChange={(v) =>
                            setInputs((lines) => lines.map((item, i) => (i === index ? { ...item, qty: v ?? 0, line_kind: "input" } : item)))
                          }
                        />
                      ) : editable ? (
                        <span className="erpMuted">{T("сначала выберите продукт", "choose a product first", "chọn sản phẩm trước")}</span>
                      ) : (
                        qtyText(line.qty, unit)
                      )}
                    </td>
                    <td className="num" data-label={T("Есть на складе", "In stock", "Tồn kho")}>
                      {line.product_id ? <span className={short ? "erpBadge bad" : ""}>{qtyText(available, unit)}</span> : "—"}
                    </td>
                    <td className="num" data-label={T("Себестоимость списания", "Write-off cost", "Giá vốn xuất")}>
                      {est == null ? "—" : vnd(est)}
                    </td>
                    {editable ? (
                      <td className="num">
                        <button
                          type="button"
                          className="erpIconBtn"
                          aria-label={T("Убрать строку", "Remove line", "Xóa dòng")}
                          onClick={() => setInputs((lines) => lines.filter((_, i) => i !== index))}
                        >
                          ×
                        </button>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {editable ? (
          <div className="erpActions">
            <button
              type="button"
              className="erpBtn"
              onClick={() => setInputs((lines) => [...lines, { product_id: "", qty: 0, planned_qty: null, line_kind: "input" }])}
            >
              + {T("Добавить", "Add", "Thêm")}
            </button>
          </div>
        ) : null}
      </section>

      <section className="erpCard">
        <h2>{T("Производственные потери", "Production waste", "Hao hụt sản xuất")}</h2>
        {waste?.massComparable ? (
          <div className="erpProcWasteGrid">
            <div>
              <span className="erpMuted">{T("Исходное сырьё", "Source mass", "Khối lượng đầu")}</span>
              <b>{formatKg(waste.inputKg)}</b>
            </div>
            <div>
              <span className="erpMuted">{T("Полезный выход", "Useful yield", "Thành phẩm hữu ích")}</span>
              <b>{formatKg(waste.outputKg)}</b>
            </div>
            <div>
              <span className="erpMuted">{T("Отходы", "Waste", "Phế liệu")}</span>
              <b>{formatKg(waste.wasteKg)}</b>
            </div>
            <div>
              <span className="erpMuted">{T("Производственный выход", "Yield %", "% thành phẩm")}</span>
              <b>{waste.yieldPct == null ? "—" : `${waste.yieldPct}%`}</b>
            </div>
            <div>
              <span className="erpMuted">{T("Производственные потери", "Waste %", "% hao hụt")}</span>
              <b>{waste.wastePct == null ? "—" : `${waste.wastePct}%`}</b>
            </div>
          </div>
        ) : (
          <p className="erpHint">
            {T(
              "Массовый баланс не считается: в документе есть несовместимые единицы (например кг и шт). Укажите причину потерь при необходимости.",
              "Mass balance is not calculated: the document mixes incompatible units (e.g. kg and pcs). Enter a waste reason if needed.",
              "Không tính cân bằng khối lượng: đơn vị không tương thích (vd kg và cái). Có thể ghi lý do hao hụt.",
            )}
          </p>
        )}
        {waste?.outputExceedsInput ? (
          <div className="erpNotice warn">
            {T(
              "Полученная масса больше исходной — возможно, добавляли воду, специи или другие компоненты.",
              "Result mass exceeds source mass — water, spices or other inputs may have been added.",
              "Khối lượng thành phẩm lớn hơn nguyên liệu — có thể đã thêm nước/gia vị.",
            )}
          </div>
        ) : null}
        <div className="erpGrid two" style={{ marginTop: 12 }}>
          <Field label={T("Причина потерь", "Waste reason", "Lý do hao hụt")}>
            <input
              value={doc.waste_reason ?? ""}
              disabled={!editable}
              placeholder={T("например trim / thaw loss", "e.g. trim / thaw loss", "vd trim / hao rã đông")}
              onChange={(event) => set("waste_reason", event.target.value || null)}
            />
          </Field>
          {!waste?.massComparable ? (
            <Field label={T("Масса потерь (кг)", "Waste mass (kg)", "Khối lượng hao (kg)")}>
              <input
                type="number"
                min={0}
                step="any"
                value={doc.waste_qty ?? ""}
                disabled={!editable}
                onChange={(event) => set("waste_qty", event.target.value === "" ? null : Number(event.target.value))}
              />
            </Field>
          ) : null}
        </div>
        <p className="erpHint">
          {T(
            "Отходы по умолчанию не приходуются на склад — их стоимость остаётся в себестоимости полезных выходов.",
            "Waste is not received into stock by default — its cost stays in the useful outputs.",
            "Phế liệu mặc định không nhập kho — giá vốn nằm trong thành phẩm hữu ích.",
          )}
        </p>
      </section>

      {editable ? (
        <>
          {problems.length ? (
            <div className="erpNotice warn">
              <ul>
                {problems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="erpActions split">
            <div className="erpRow">
              <button
                type="button"
                className="erpBtn ghost"
                disabled={busy || (!dirty && Boolean(doc.id))}
                onClick={() => void saveDraft(T("Черновик сохранён", "Draft saved", "Đã lưu nháp"))}
              >
                {T("Сохранить черновик", "Save draft", "Lưu nháp")}
              </button>
              {doc.id ? (
                <button type="button" className="erpBtn ghost" disabled={busy} onClick={() => void remove()}>
                  {T("Удалить черновик", "Delete draft", "Xóa nháp")}
                </button>
              ) : null}
            </div>
            <button type="button" className="erpBtn primary" disabled={busy || problems.length > 0} onClick={() => void post()}>
              {busy ? savingText() : T("Сохранить", "Save", "Lưu")}
            </button>
          </div>
          <p className="erpHint">
            {T(
              "Остатки меняются только после сохранения (проведения): исходные списываются один раз, все полученные приходуются.",
              "Stock moves only when saved (posted): sources are written off once, all results are received.",
              "Tồn kho chỉ đổi khi lưu (ghi sổ): trừ nguyên liệu một lần, nhập tất cả thành phẩm.",
            )}
          </p>
        </>
      ) : (
        <>
          <div className="erpActions">
            <NavLink href={PROCESSING_NEW_HREF} className="erpBtn primary">
              {T("Добавить", "Add", "Thêm")}
            </NavLink>
            <NavLink href="/erp/stock" className="erpBtn">
              {T("Открыть остатки", "Open stock", "Xem tồn kho")}
            </NavLink>
            {doc.status === "posted" ? (
              <button type="button" className="erpBtn danger" disabled={busy} onClick={() => void cancelDoc()}>
                {T("Отменить переработку", "Cancel processing", "Hủy chế biến")}
              </button>
            ) : null}
          </div>
          <p className="erpHint">
            {T("Проводил", "Posted by", "Ghi sổ bởi")} {doc.posted_by ?? "—"} · {dateTimeText(doc.posted_at)}
            {doc.total_cost != null || doc.cost_known === false
              ? ` · ${T("себестоимость", "cost", "giá vốn")} ${doc.cost_known === false ? T("неполная", "incomplete", "chưa đủ") : vnd(doc.total_cost)}`
              : ""}
          </p>
        </>
      )}
    </div>
  );
}
