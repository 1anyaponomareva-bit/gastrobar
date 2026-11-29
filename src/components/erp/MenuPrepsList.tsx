"use client";

import { Suspense, useMemo, useState } from "react";
import { productTitle, recipeYieldUnitCostEstimate } from "@/lib/erp/costing";
import { withMenuListReturn } from "@/lib/erp/menuListQuery";
import type { ErpProduct } from "@/lib/erp/types";
import { CatalogTable, Caret, type CatalogColumn } from "./CatalogTable";
import { useErp } from "./ErpShell";
import { DropMenu, MultiSelect } from "./filters";
import { costContextOf } from "./menuFields";
import { useMenuListQuery } from "./menuListState";
import { MENU_HREFS } from "./menuNav";
import { NavLink, qtyText, T, unitLabel, vnd } from "./ui";
import { recipeForProduct, YieldComposition } from "./YieldComposition";

type Row = ErpProduct & {
  yieldText: string;
  cost: number | null;
  costComplete: boolean;
  recipeStatus: string;
  prepKind: string;
  recipeBucket: "active" | "draft" | "none";
};

function tabLabel(tab: { name_en: string; name_vn: string; name_ru: string; code: string }): string {
  return tab.name_ru || tab.name_en || tab.name_vn || tab.code;
}

export function MenuPrepsList() {
  return (
    <Suspense fallback={null}>
      <MenuPrepsTable />
    </Suspense>
  );
}

function MenuPrepsTable() {
  const { state, act } = useErp();
  const list = useMenuListQuery(MENU_HREFS.preps);
  const query = list.q;
  const kinds = list.category;
  const units = list.unit;
  const archived = list.archived;
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<string[]>([]);
  const ctx = useMemo(() => (state ? costContextOf(state) : null), [state]);

  const prepTabOptions = useMemo(() => {
    if (!state) return [];
    return (state.prepTabs ?? [])
      .filter((tab) => !tab.archived_at)
      .slice()
      .sort((a, b) => a.sort - b.sort || tabLabel(a).localeCompare(tabLabel(b), "ru"))
      .map((tab) => ({ id: tab.code, label: tabLabel(tab) }));
  }, [state]);

  const unitOptions = useMemo(() => {
    if (!state) return [];
    const seen = new Set<string>();
    for (const product of state.products) {
      if (product.type !== "semi_finished" || product.archived_at) continue;
      const unit = product.base_unit || "none";
      seen.add(unit);
    }
    return [...seen]
      .sort()
      .map((id) => ({ id, label: id === "none" ? "—" : unitLabel(id) }));
  }, [state]);

  if (!state || !ctx) return null;

  const q = query.trim().toLowerCase();
  const kindSet = new Set(kinds);
  const unitSet = new Set(units);
  const statusSet = new Set(statuses);
  const pool = state.products.filter((p) => p.type === "semi_finished" && Boolean(p.archived_at) === archived);
  const rows: Row[] = pool
    .map((p) => {
      const recipes = state.recipes.filter((r) => r.product_id === p.id);
      const active = recipes.find((r) => r.status === "active");
      const draft = recipes.find((r) => r.status === "draft");
      const costRecipe = active ?? draft;
      const prepKind = String(costRecipe?.kind || "prep").trim().toLowerCase() || "prep";
      const recipeBucket = active ? "active" : draft ? "draft" : "none";
      const yieldText = !costRecipe?.yield_qty
        ? "—"
        : costRecipe.yield_pieces && p.base_unit !== "pcs"
          ? `${qtyText(costRecipe.yield_qty, p.base_unit)} · ${costRecipe.yield_pieces} ${unitLabel("pcs")}`
          : qtyText(costRecipe.yield_qty, p.base_unit);
      const estimate = costRecipe ? recipeYieldUnitCostEstimate(ctx, costRecipe) : { amount: null, complete: true };
      return {
        ...p,
        yieldText,
        cost: estimate.amount,
        costComplete: estimate.complete,
        prepKind,
        recipeBucket: recipeBucket as Row["recipeBucket"],
        recipeStatus:
          recipeBucket === "active"
            ? ""
            : recipeBucket === "draft"
              ? T("черновик", "draft", "nháp")
              : T("нет рецептуры", "no recipe", "chưa có công thức"),
      };
    })
    .filter((row) => {
      if (
        q &&
        !`${row.name_en} ${row.name_vn} ${row.names?.ru ?? ""} ${row.code}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (kindSet.size && !kindSet.has(row.prepKind)) return false;
      if (unitSet.size && !unitSet.has(row.base_unit || "none")) return false;
      if (statusSet.size && !statusSet.has(row.recipeBucket)) return false;
      return true;
    });

  const columns: CatalogColumn<Row>[] = [
    {
      id: "name",
      label: T("Название", "Name", "Tên"),
      locked: true,
      cell: (row) => (
        <>
          <NavLink href={withMenuListReturn(`/erp/preps/recipe/${row.id}`, list.href)} className="erpName">
            {productTitle(row)}
          </NavLink>
          {row.recipeStatus ? <span className="erpBadge warn">{row.recipeStatus}</span> : null}
        </>
      ),
      text: (row) => productTitle(row),
    },
    { id: "yield", label: T("Нормативный выход", "Standard yield", "Sản lượng chuẩn"), cell: (row) => row.yieldText, text: (row) => row.yieldText },
    {
      id: "cost",
      label: T("Себестоимость единицы", "Unit cost", "Giá vốn / đơn vị"),
      num: true,
      cell: (row) =>
        row.cost == null ? (
          "—"
        ) : (
          <span
            className={row.costComplete ? undefined : "erpCostApprox"}
            title={
              row.costComplete
                ? undefined
                : T(
                    "Приблизительно: не у всех ингредиентов есть цена",
                    "Approximate: some ingredients have no price",
                    "Tạm tính: một số nguyên liệu chưa có giá",
                  )
            }
          >
            {vnd(row.cost)} / {unitLabel(row.base_unit)}
          </span>
        ),
      text: (row) => (row.cost == null ? "" : String(Math.round(row.cost))),
    },
  ];

  return (
    <CatalogTable
      storeKey="gastrofood-erp-menu-preps"
      activeHref={MENU_HREFS.preps}
      title={T("Полуфабрикаты", "Semi-finished", "Bán thành phẩm")}
      sheetName="menu-preps"
      columns={columns}
      rows={rows}
      query={query}
      onQuery={(value) => list.set({ q: value })}
      listHref={list.href}
      urlSort={list.sort || undefined}
      urlDesc={list.desc}
      onSortChange={(sort, desc) => list.set({ sort, desc })}
      searchPlaceholder={T("Быстрый поиск", "Quick search", "Tìm nhanh")}
      catalogEmpty={!state.products.some((p) => p.type === "semi_finished")}
      emptyTitle={T("Пока нет полуфабрикатов", "No semi-finished products yet", "Chưa có bán thành phẩm")}
      emptyText={T("Создайте полуфабрикат с рецептурой. Изготовление партии — отдельный складской документ, остатки сами не меняются от карточки.", "Create a semi-finished product with a recipe. Making a batch is a stock document; editing the card does not move stock.", "Tạo bán thành phẩm với công thức. Sản xuất mẻ là chứng từ kho.")}
      addHref="/erp/preps/recipe/new"
      addLabel={T("Добавить", "Add", "Thêm")}
      extraActions={
        <NavLink href="/erp/menu/processing/new" className="erpBtn">
          {T("Переработка", "Processing", "Chế biến")}
        </NavLink>
      }
      rowHref={(row) => `/erp/preps/recipe/${row.id}`}
      expandedId={detailsId}
      rowExpand={(row) => <YieldComposition state={state} recipe={recipeForProduct(state, row.id)} />}
      onTrash={async (ids) => {
        for (const id of ids) await act({ action: "setArchived", entity: "product", id, archived: !archived }, false);
      }}
      filterBar={
        <>
          <MultiSelect
            label={T("Категория", "Category", "Nhóm")}
            options={prepTabOptions}
            value={kinds}
            onChange={(value) => list.set({ category: value })}
            searchable
            emptyLabel={T("Все категории", "All categories", "Tất cả nhóm")}
          />
          <MultiSelect
            label={T("Ед. измерения", "Unit", "Đơn vị")}
            options={unitOptions}
            value={units}
            onChange={(value) => list.set({ unit: value })}
            emptyLabel={T("Все единицы", "All units", "Tất cả đơn vị")}
          />
          <MultiSelect
            label={T("Рецептура", "Recipe", "Công thức")}
            options={[
              { id: "active", label: T("Активная", "Active", "Đang dùng") },
              { id: "draft", label: T("Черновик", "Draft", "Nháp") },
              { id: "none", label: T("Нет рецептуры", "No recipe", "Chưa có công thức") },
            ]}
            value={statuses}
            onChange={setStatuses}
            emptyLabel={T("Все статусы", "All statuses", "Tất cả trạng thái")}
          />
          <DropMenu
            trigger={({ open, toggle }) => (
              <button type="button" className={`erpFilterBtn ${archived ? "on" : ""}`} aria-expanded={open} onClick={toggle}>
                <span>+ {T("Фильтр", "Filter", "Bộ lọc")}</span>
                <Caret />
              </button>
            )}
          >
            {() => (
              <div className="erpDropList">
                <label className="erpDropItem">
                  <input type="checkbox" checked={archived} onChange={(e) => list.set({ archived: e.target.checked })} />
                  <span>{T("Архив", "Archived", "Lưu trữ")}</span>
                </label>
              </div>
            )}
          </DropMenu>
        </>
      }
      rowEnd={(row) => (
        <>
          <button
            type="button"
            className="erpLink"
            onClick={(event) => {
              event.stopPropagation();
              setDetailsId(row.id === detailsId ? null : row.id);
            }}
          >
            {T("Состав", "Composition", "Thành phần")}
          </button>
          <NavLink href={withMenuListReturn(`/erp/preps/recipe/${row.id}`, list.href)} className="erpLink">
            {T("Ред.", "Edit", "Sửa")}
          </NavLink>
        </>
      )}
      rowMenu={(row) => (
        <>
          <NavLink href={withMenuListReturn(`/erp/preps/recipe/${row.id}`, list.href)} className="erpDropAction">
            {T("Открыть рецепт", "Open recipe", "Mở công thức")}
          </NavLink>
          <NavLink href="/erp/menu/processing" className="erpDropAction">
            {T("Переработки", "Processing", "Chế biến")}
          </NavLink>
        </>
      )}
    />
  );
}
