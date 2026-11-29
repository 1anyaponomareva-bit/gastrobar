"use client";

import { useMemo, useState } from "react";
import type { ErpPrepTab, ErpState } from "@/lib/erp/types";
import { useErpRouter } from "./erpHref";
import { CatalogTable, type CatalogColumn } from "./CatalogTable";
import { ExtraNameFields } from "./ExtraNameFields";
import { useErp } from "./ErpShell";
import { MultiSelect } from "./filters";
import { MenuFormShell } from "./MenuFormShell";
import { MENU_HREFS } from "./menuNav";
import { Empty, NavLink, T } from "./ui";

type PrepCatRow = ErpPrepTab & { recipeCount: number; kind: "system" | "custom" };

const SYSTEM_CODES = new Set(["sauce", "prep"]);

function tabLabel(tab: Pick<ErpPrepTab, "name_en" | "name_vn" | "name_ru" | "code">): string {
  return tab.name_ru || tab.name_en || tab.name_vn || tab.code;
}

function isSystemCode(code: string): boolean {
  return SYSTEM_CODES.has(String(code || "").trim().toLowerCase());
}

function prepCategoryRows(state: ErpState): PrepCatRow[] {
  const counts = new Map<string, number>();
  for (const recipe of state.recipes) {
    const code = String(recipe.kind || "prep").trim().toLowerCase();
    if (!code || code === "dish") continue;
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  const tabs = (state.prepTabs ?? []).filter((tab) => !tab.archived_at);
  return [...tabs]
    .sort((a, b) => a.sort - b.sort || tabLabel(a).localeCompare(tabLabel(b), "ru"))
    .map((tab) => ({
      ...tab,
      recipeCount: counts.get(tab.code) ?? 0,
      kind: isSystemCode(tab.code) ? "system" : "custom",
    }));
}

function editHref(row: { id: string }) {
  return `${MENU_HREFS.prepCategories}/${row.id}`;
}

export function MenuPrepCategoriesPage() {
  const { state, act } = useErp();
  const [query, setQuery] = useState("");
  const [kinds, setKinds] = useState<string[]>([]);
  const [usage, setUsage] = useState<string[]>([]);
  const [codes, setCodes] = useState<string[]>([]);

  const allRows = useMemo(() => (state ? prepCategoryRows(state) : []), [state]);
  const categoryOptions = useMemo(
    () => allRows.map((row) => ({ id: row.code, label: tabLabel(row) })),
    [allRows],
  );

  const q = query.trim().toLowerCase();
  const kindSet = new Set(kinds);
  const usageSet = new Set(usage);
  const codeSet = new Set(codes);
  const rows = allRows.filter((row) => {
    if (q && !`${row.name_en} ${row.name_vn} ${row.name_ru} ${row.code}`.toLowerCase().includes(q)) return false;
    if (kindSet.size && !kindSet.has(row.kind)) return false;
    if (usageSet.size) {
      const bucket = row.recipeCount > 0 ? "used" : "empty";
      if (!usageSet.has(bucket)) return false;
    }
    if (codeSet.size && !codeSet.has(row.code)) return false;
    return true;
  });

  if (!state) return null;

  const columns: CatalogColumn<PrepCatRow>[] = [
    {
      id: "name",
      label: T("Категория", "Category", "Nhóm"),
      locked: true,
      cell: (row) => tabLabel(row),
      text: (row) => tabLabel(row),
    },
    {
      id: "code",
      label: T("Код", "Code", "Mã"),
      cell: (row) => row.code,
      text: (row) => row.code,
    },
    {
      id: "count",
      label: T("Карт в категории", "Cards in category", "Số thẻ trong nhóm"),
      num: true,
      cell: (row) => String(row.recipeCount),
      text: (row) => String(row.recipeCount),
    },
  ];

  const remove = (row: PrepCatRow) => {
    const label = tabLabel(row);
    if (row.kind === "system") {
      window.alert(
        T(
          `«${label}» — системная категория. Её нельзя удалить, только переименовать.`,
          `“${label}” is a built-in category. Rename it, but do not delete it.`,
          `“${label}” là nhóm hệ thống. Có thể đổi tên, không xóa.`,
        ),
      );
      return;
    }
    if (
      !window.confirm(
        T(
          `Удалить «${label}»? Карточки с этой вкладкой останутся, но категория исчезнет из списка.`,
          `Delete “${label}”? Cards keep the tab code, but the category leaves the list.`,
          `Xóa “${label}”? Thẻ giữ mã mục, nhưng nhóm biến mất khỏi danh sách.`,
        ),
      )
    ) {
      return;
    }
    void act({ action: "archivePrepTab", id: row.id }, T("Категория удалена", "Category deleted", "Đã xóa nhóm"));
  };

  return (
    <CatalogTable
      storeKey="gastrofood-erp-menu-prep-cats"
      activeHref={MENU_HREFS.prepCategories}
      title={T("Категории полуфабрикатов", "Semi-finished categories", "Nhóm bán thành phẩm")}
      sheetName="menu-prep-categories"
      columns={columns}
      rows={rows}
      query={query}
      onQuery={setQuery}
      searchPlaceholder={T("Быстрый поиск", "Quick search", "Tìm nhanh")}
      addHref={`${MENU_HREFS.prepCategories}/new`}
      addLabel={T("Добавить", "Add", "Thêm")}
      rowHref={editHref}
      hideMore
      hideCheck
      defaultSort="name"
      emptyTitle={T("Категорий полуфабрикатов пока нет", "No semi-finished categories yet", "Chưa có nhóm bán thành phẩm")}
      emptyMessage={T(
        "Нет категорий, соответствующих выбранным фильтрам",
        "No categories match the selected filters",
        "Không có nhóm khớp bộ lọc",
      )}
      filterBar={
        <>
          <MultiSelect
            label={T("Категория", "Category", "Nhóm")}
            options={categoryOptions}
            value={codes}
            onChange={setCodes}
            searchable
            emptyLabel={T("Все категории", "All categories", "Tất cả nhóm")}
          />
          <MultiSelect
            label={T("Тип", "Type", "Loại")}
            options={[
              { id: "system", label: T("Системные", "Built-in", "Hệ thống") },
              { id: "custom", label: T("Свои", "Custom", "Tự tạo") },
            ]}
            value={kinds}
            onChange={setKinds}
            emptyLabel={T("Все типы", "All types", "Tất cả loại")}
          />
          <MultiSelect
            label={T("Использование", "Usage", "Dùng")}
            options={[
              { id: "used", label: T("С картами", "With cards", "Có thẻ") },
              { id: "empty", label: T("Пустые", "Empty", "Trống") },
            ]}
            value={usage}
            onChange={setUsage}
            emptyLabel={T("Все", "All", "Tất cả")}
          />
        </>
      }
      rowEnd={(row) => (
        <NavLink href={editHref(row)} className="erpLink">
          {T("Ред.", "Edit", "Sửa")}
        </NavLink>
      )}
      rowMenu={(row, close) => (
        <button
          type="button"
          className="erpDropAction erpDanger"
          onClick={() => {
            close();
            remove(row);
          }}
        >
          {T("Удалить", "Delete", "Xóa")}
        </button>
      )}
    />
  );
}

export function MenuPrepCategoryNewPage() {
  return <MenuPrepCategoryForm />;
}

export function MenuPrepCategoryEditPage({ id }: { id: string }) {
  const { state } = useErp();
  if (!state) return null;
  const category = (state.prepTabs ?? []).find((row) => row.id === id && !row.archived_at);
  if (!category) {
    return (
      <Empty
        title={T("Категория не найдена", "Category not found", "Không thấy nhóm")}
        text={T("Её уже удалили или ссылка устарела.", "It may already be deleted or the link is old.", "Có thể đã xóa hoặc link cũ.")}
        action={
          <NavLink href={MENU_HREFS.prepCategories} className="erpBtn">
            {T("К списку", "Back to list", "Về danh sách")}
          </NavLink>
        }
      />
    );
  }
  return <MenuPrepCategoryForm category={category} />;
}

function MenuPrepCategoryForm({ category }: { category?: ErpPrepTab }) {
  const { act, busy } = useErp();
  const router = useErpRouter();
  const [nameEn, setNameEn] = useState(category?.name_en ?? "");
  const [nameVn, setNameVn] = useState(category?.name_vn ?? "");
  const [names, setNames] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    const ru = String(category?.name_ru || "").trim();
    if (ru) out.ru = ru;
    return out;
  });
  const title = category
    ? T("Редактирование категории полуфабрикатов", "Edit semi-finished category", "Sửa nhóm bán thành phẩm")
    : T("Добавление категории полуфабрикатов", "Add semi-finished category", "Thêm nhóm bán thành phẩm");

  const nameRu = useMemo(() => String(names.ru || "").trim(), [names]);

  return (
    <MenuFormShell
      backHref={MENU_HREFS.prepCategories}
      backLabel={T("Категории полуфабрикатов", "Semi-finished categories", "Nhóm bán thành phẩm")}
      activeHref={MENU_HREFS.prepCategories}
      title={title}
      footer={
        <button
          type="button"
          className="erpBtn primary"
          disabled={busy || !(nameEn.trim() || nameRu || nameVn.trim())}
          onClick={async () => {
            const english = nameEn.trim() || nameRu || nameVn.trim();
            if (!english) return;
            const saved = await act(
              {
                action: "savePrepTab",
                value: {
                  id: category?.id,
                  code: category?.code,
                  name_en: english,
                  name_vn: nameVn.trim(),
                  name_ru: nameRu,
                  sort: category?.sort ?? 100,
                },
              },
              category
                ? T("Категория сохранена", "Category saved", "Đã lưu nhóm")
                : T("Категория создана", "Category created", "Đã tạo nhóm"),
            );
            if (saved) router.push(MENU_HREFS.prepCategories);
          }}
        >
          {T("Сохранить", "Save", "Lưu")}
        </button>
      }
    >
      <section className="erpCard">
        <ExtraNameFields
          en={nameEn}
          vn={nameVn}
          names={names}
          onEn={setNameEn}
          onVn={setNameVn}
          onNames={setNames}
          autoFocus
        />
        {category ? (
          <p className="erpHint" style={{ marginTop: 12 }}>
            {T("Код вкладки", "Tab code", "Mã mục")}: <code>{category.code}</code>
          </p>
        ) : (
          <p className="erpHint" style={{ marginTop: 12 }}>
            {T(
              "После сохранения категория появится в списке «Вкладка» на карточках полуфабрикатов и в Recipes.",
              "After save it appears in the prep card Tab list and in Recipes.",
              "Sau khi lưu sẽ hiện trong mục Tab của bán thành phẩm và Recipes.",
            )}
          </p>
        )}
      </section>
    </MenuFormShell>
  );
}
