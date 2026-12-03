"use client";

import { useMemo, useState } from "react";
import type {
  ErpModifierGroup,
  ErpModifierOperationType,
  ErpModifierOption,
  ErpModifierOptionComponent,
  ErpModifierSelectionType,
  ErpState,
} from "@/lib/erp/types";
import { useErpRouter } from "./erpHref";
import { CatalogTable, type CatalogColumn } from "./CatalogTable";
import { ExtraNameFields } from "./ExtraNameFields";
import { useErp } from "./ErpShell";
import { IngredientPicker } from "./IngredientPicker";
import { MenuFormShell } from "./MenuFormShell";
import { MENU_HREFS } from "./menuNav";
import { Empty, Field, NavLink, NumberInput, QtyInput, T, unitLabel, unitOf } from "./ui";

type GroupRow = ErpModifierGroup & { optionCount: number; dishCount: number };

function groupLabel(group: Pick<ErpModifierGroup, "name_en" | "name_vn" | "names" | "code">): string {
  const ru = String(group.names?.ru || "").trim();
  return ru || group.name_en || group.name_vn || group.code;
}

function selectionLabel(type: ErpModifierSelectionType): string {
  switch (type) {
    case "multi_select":
      return T("Несколько", "Multi select", "Chọn nhiều");
    case "quantity_select":
      return T("Количество", "Quantity select", "Chọn số lượng");
    default:
      return T("Один", "Single select", "Chọn một");
  }
}

function operationLabel(type: ErpModifierOperationType): string {
  switch (type) {
    case "replace":
      return T("Замена", "Replace", "Thay thế");
    case "remove":
      return T("Убрать", "Remove", "Gỡ");
    case "preference":
      return T("Предпочтение", "Preference", "Tuỳ chọn");
    default:
      return T("Добавить", "Add", "Thêm");
  }
}

function activeGroups(state: ErpState): ErpModifierGroup[] {
  return (state.modifierGroups ?? []).filter((g) => !g.archived_at);
}

function dishCountForGroup(state: ErpState, groupId: string): number {
  return state.dishes.filter((d) => !d.archived_at && (d.modifier_group_links ?? []).some((l) => l.group_id === groupId && l.is_active))
    .length;
}

export function ModifierGroupsPage() {
  const { state, act } = useErp();
  const [query, setQuery] = useState("");

  const allRows = useMemo(() => {
    if (!state) return [] as GroupRow[];
    return activeGroups(state)
      .map((group) => ({
        ...group,
        optionCount: group.options.filter((o) => !o.archived_at).length,
        dishCount: dishCountForGroup(state, group.id),
      }))
      .sort((a, b) => a.sort - b.sort || groupLabel(a).localeCompare(groupLabel(b), "ru"));
  }, [state]);

  const q = query.trim().toLowerCase();
  const rows = allRows.filter((row) => {
    if (!q) return true;
    return `${row.name_en} ${row.name_vn} ${row.names?.ru ?? ""} ${row.code}`.toLowerCase().includes(q);
  });

  if (!state) return null;

  const columns: CatalogColumn<GroupRow>[] = [
    {
      id: "name",
      label: T("Группа", "Group", "Nhóm"),
      locked: true,
      cell: (row) => groupLabel(row),
      text: (row) => groupLabel(row),
    },
    {
      id: "type",
      label: T("Выбор", "Selection", "Chọn"),
      cell: (row) => selectionLabel(row.selection_type),
      text: (row) => selectionLabel(row.selection_type),
    },
    {
      id: "options",
      label: T("Опции", "Options", "Tuỳ chọn"),
      num: true,
      cell: (row) => String(row.optionCount),
      text: (row) => String(row.optionCount),
    },
    {
      id: "dishes",
      label: T("Блюда", "Dishes", "Món"),
      num: true,
      cell: (row) => String(row.dishCount),
      text: (row) => String(row.dishCount),
    },
    {
      id: "required",
      label: T("Обязательная", "Required", "Bắt buộc"),
      cell: (row) => (row.is_required ? T("да", "yes", "có") : T("нет", "no", "không")),
      text: (row) => (row.is_required ? "yes" : "no"),
    },
  ];

  const archive = (row: GroupRow) => {
    const label = groupLabel(row);
    if (
      !window.confirm(
        T(
          `Архивировать «${label}»? Ссылки в блюдах останутся, группа исчезнет из каталога.`,
          `Archive “${label}”? Dish links stay, but the group leaves the catalog.`,
          `Lưu trữ “${label}”? Liên kết món giữ lại, nhóm biến mất khỏi catalogue.`,
        ),
      )
    ) {
      return;
    }
    void act({ action: "archiveModifierGroup", id: row.id, archived: true }, T("Группа в архиве", "Group archived", "Đã lưu trữ nhóm"));
  };

  return (
    <CatalogTable
      storeKey="gastrofood-erp-modifier-groups"
      activeHref={MENU_HREFS.modifierGroups}
      title={T("Группы модификаторов", "Modifier Groups", "Nhóm tuỳ chọn")}
      sheetName="modifier-groups"
      columns={columns}
      rows={rows}
      query={query}
      onQuery={setQuery}
      searchPlaceholder={T("Быстрый поиск", "Quick search", "Tìm nhanh")}
      addHref={`${MENU_HREFS.modifierGroups}/new`}
      addLabel={T("Добавить", "Add", "Thêm")}
      rowHref={(row) => `${MENU_HREFS.modifierGroups}/${row.id}`}
      hideMore
      hideCheck
      defaultSort="name"
      emptyTitle={T("Групп модификаторов пока нет", "No modifier groups yet", "Chưa có nhóm tuỳ chọn")}
      emptyMessage={T(
        "Нет групп, соответствующих поиску",
        "No groups match the search",
        "Không có nhóm khớp tìm kiếm",
      )}
      rowEnd={(row) => (
        <NavLink href={`${MENU_HREFS.modifierGroups}/${row.id}`} className="erpLink">
          {T("Ред.", "Edit", "Sửa")}
        </NavLink>
      )}
      rowMenu={(row, close) => (
        <button
          type="button"
          className="erpDropAction erpDanger"
          onClick={() => {
            close();
            archive(row);
          }}
        >
          {T("В архив", "Archive", "Lưu trữ")}
        </button>
      )}
    />
  );
}

export function ModifierGroupNewPage() {
  return <ModifierGroupEditor />;
}

export function ModifierGroupEditPage({ id }: { id: string }) {
  const { state } = useErp();
  if (!state) return null;
  const group = activeGroups(state).find((row) => row.id === id);
  if (!group) {
    return (
      <Empty
        title={T("Группа не найдена", "Group not found", "Không thấy nhóm")}
        text={T("Её уже архивировали или ссылка устарела.", "It may already be archived or the link is old.", "Có thể đã lưu trữ hoặc link cũ.")}
        action={
          <NavLink href={MENU_HREFS.modifierGroups} className="erpBtn">
            {T("К списку", "Back to list", "Về danh sách")}
          </NavLink>
        }
      />
    );
  }
  return <ModifierGroupEditor group={group} />;
}

type OptionDraft = {
  id?: string;
  code: string;
  name_en: string;
  name_vn: string;
  names: Record<string, string>;
  operation_type: ErpModifierOperationType;
  price_adjustment: number | null;
  is_default: boolean;
  max_quantity: number | null;
  is_active: boolean;
  sort: number;
  components: ComponentDraft[];
};

type ComponentDraft = {
  id?: string;
  product_id: string;
  qty: number | null;
  unit: string | null;
  operation_type: ErpModifierOperationType | "";
  replacement_target_product_id: string;
  sort: number;
};

function toOptionDraft(option: ErpModifierOption, index: number): OptionDraft {
  return {
    id: option.id,
    code: option.code,
    name_en: option.name_en,
    name_vn: option.name_vn,
    names: { ...(option.names ?? {}) },
    operation_type: option.operation_type,
    price_adjustment: option.price_adjustment,
    is_default: option.is_default,
    max_quantity: option.max_quantity,
    is_active: option.is_active,
    sort: option.sort ?? (index + 1) * 10,
    components: (option.components ?? []).map((c, i) => toComponentDraft(c, i)),
  };
}

function toComponentDraft(component: ErpModifierOptionComponent, index: number): ComponentDraft {
  return {
    id: component.id,
    product_id: component.product_id,
    qty: component.qty,
    unit: component.unit,
    operation_type: component.operation_type ?? "",
    replacement_target_product_id: component.replacement_target_product_id ?? "",
    sort: component.sort ?? (index + 1) * 10,
  };
}

function blankOption(sort: number): OptionDraft {
  return {
    code: "",
    name_en: "",
    name_vn: "",
    names: {},
    operation_type: "add",
    price_adjustment: 0,
    is_default: false,
    max_quantity: 1,
    is_active: true,
    sort,
    components: [],
  };
}

function blankComponent(sort: number): ComponentDraft {
  return {
    product_id: "",
    qty: null,
    unit: null,
    operation_type: "",
    replacement_target_product_id: "",
    sort,
  };
}

function ModifierGroupEditor({ group }: { group?: ErpModifierGroup }) {
  const { state, act, busy } = useErp();
  const router = useErpRouter();
  const [nameEn, setNameEn] = useState(group?.name_en ?? "");
  const [nameVn, setNameVn] = useState(group?.name_vn ?? "");
  const [names, setNames] = useState<Record<string, string>>(() => ({ ...(group?.names ?? {}) }));
  const [code, setCode] = useState(group?.code ?? "");
  const [selectionType, setSelectionType] = useState<ErpModifierSelectionType>(group?.selection_type ?? "single_select");
  const [isRequired, setIsRequired] = useState(group?.is_required ?? false);
  const [minSelect, setMinSelect] = useState<number | null>(group?.min_select ?? 0);
  const [maxSelect, setMaxSelect] = useState<number | null>(group?.max_select ?? 1);
  const [allowQty, setAllowQty] = useState(group?.allow_multiple_quantity ?? false);
  const [sort, setSort] = useState<number | null>(group?.sort ?? 100);
  const [options, setOptions] = useState<OptionDraft[]>(() =>
    (group?.options ?? [])
      .filter((o) => !o.archived_at)
      .sort((a, b) => a.sort - b.sort)
      .map((o, i) => toOptionDraft(o, i)),
  );

  if (!state) return null;

  const title = group
    ? T("Редактирование группы модификаторов", "Edit modifier group", "Sửa nhóm tuỳ chọn")
    : T("Новая группа модификаторов", "New modifier group", "Nhóm tuỳ chọn mới");

  const save = async () => {
    const english = nameEn.trim() || String(names.ru || "").trim() || nameVn.trim();
    if (!english) return;
    const payload = {
      id: group?.id,
      code: code.trim() || undefined,
      name_en: english,
      name_vn: nameVn.trim(),
      names,
      selection_type: selectionType,
      is_required: isRequired,
      min_select: minSelect ?? 0,
      max_select: maxSelect,
      allow_multiple_quantity: allowQty || selectionType === "quantity_select",
      is_active: true,
      sort: sort ?? 100,
      options: options.map((option, index) => ({
        id: option.id,
        code: option.code.trim() || undefined,
        name_en: option.name_en.trim() || String(option.names.ru || "").trim() || `option-${index + 1}`,
        name_vn: option.name_vn.trim(),
        names: option.names,
        operation_type: option.operation_type,
        price_adjustment: option.price_adjustment ?? 0,
        is_default: option.is_default,
        max_quantity: option.max_quantity,
        is_active: option.is_active,
        sort: option.sort || (index + 1) * 10,
        components: option.components
          .filter((c) => c.product_id && c.qty != null)
          .map((c, ci) => ({
            id: c.id,
            product_id: c.product_id,
            qty: c.qty,
            unit: unitOf(state, c.product_id) || c.unit || undefined,
            operation_type: c.operation_type || null,
            replacement_target_product_id: c.replacement_target_product_id || null,
            sort: c.sort || (ci + 1) * 10,
          })),
      })),
    };
    const saved = await act(
      { action: "saveModifierGroup", group: payload },
      group ? T("Группа сохранена", "Group saved", "Đã lưu nhóm") : T("Группа создана", "Group created", "Đã tạo nhóm"),
    );
    if (saved) router.push(MENU_HREFS.modifierGroups);
  };

  return (
    <MenuFormShell
      backHref={MENU_HREFS.modifierGroups}
      backLabel={T("Группы модификаторов", "Modifier Groups", "Nhóm tuỳ chọn")}
      activeHref={MENU_HREFS.modifierGroups}
      title={title}
      footer={
        <button type="button" className="erpBtn primary" disabled={busy || !(nameEn.trim() || names.ru || nameVn.trim())} onClick={() => void save()}>
          {T("Сохранить", "Save", "Lưu")}
        </button>
      }
    >
      <section className="erpCard">
        <h2>{T("Основное", "Basics", "Cơ bản")}</h2>
        <ExtraNameFields en={nameEn} vn={nameVn} names={names} onEn={setNameEn} onVn={setNameVn} onNames={setNames} autoFocus />
        <div className="erpGrid two" style={{ marginTop: 12 }}>
          <Field label={T("Код", "Code", "Mã")} hint={T("Латиница, уникальный", "Latin, unique", "Latin, duy nhất")}>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="choose-your-side" />
          </Field>
          <Field label={T("Тип выбора", "Selection type", "Kiểu chọn")}>
            <select value={selectionType} onChange={(e) => setSelectionType(e.target.value as ErpModifierSelectionType)}>
              <option value="single_select">{selectionLabel("single_select")}</option>
              <option value="multi_select">{selectionLabel("multi_select")}</option>
              <option value="quantity_select">{selectionLabel("quantity_select")}</option>
            </select>
          </Field>
          <Field label={T("Min", "Min", "Min")}>
            <NumberInput value={minSelect} onChange={setMinSelect} />
          </Field>
          <Field label={T("Max", "Max", "Max")}>
            <NumberInput value={maxSelect} onChange={setMaxSelect} />
          </Field>
          <Field label={T("Сортировка", "Sort", "Thứ tự")}>
            <NumberInput value={sort} onChange={setSort} />
          </Field>
          <label className="erpCheck">
            <input type="checkbox" checked={isRequired} onChange={(e) => setIsRequired(e.target.checked)} />
            {T("Обязательная группа", "Required group", "Nhóm bắt buộc")}
          </label>
          <label className="erpCheck">
            <input type="checkbox" checked={allowQty} onChange={(e) => setAllowQty(e.target.checked)} />
            {T("Разрешить количество > 1", "Allow quantity > 1", "Cho phép số lượng > 1")}
          </label>
        </div>
      </section>

      <section className="erpCard">
        <h2>{T("Опции", "Options", "Tuỳ chọn")}</h2>
        {options.map((option, index) => (
          <div key={option.id ?? `new-${index}`} className="erpCard" style={{ marginBottom: 12 }}>
            <div className="erpGrid two">
              <ExtraNameFields
                en={option.name_en}
                vn={option.name_vn}
                names={option.names}
                onEn={(value) => setOptions((prev) => prev.map((row, i) => (i === index ? { ...row, name_en: value } : row)))}
                onVn={(value) => setOptions((prev) => prev.map((row, i) => (i === index ? { ...row, name_vn: value } : row)))}
                onNames={(value) => setOptions((prev) => prev.map((row, i) => (i === index ? { ...row, names: value } : row)))}
              />
              <Field label={T("Код опции", "Option code", "Mã tuỳ chọn")}>
                <input
                  value={option.code}
                  onChange={(e) => setOptions((prev) => prev.map((row, i) => (i === index ? { ...row, code: e.target.value } : row)))}
                />
              </Field>
              <Field label={T("Операция", "Operation", "Thao tác")}>
                <select
                  value={option.operation_type}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((row, i) => (i === index ? { ...row, operation_type: e.target.value as ErpModifierOperationType } : row)),
                    )
                  }
                >
                  {(["add", "replace", "remove", "preference"] as ErpModifierOperationType[]).map((op) => (
                    <option key={op} value={op}>
                      {operationLabel(op)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={T("Наценка, ₫", "Price adjustment, ₫", "Phụ thu, ₫")}>
                <NumberInput
                  value={option.price_adjustment}
                  onChange={(value) => setOptions((prev) => prev.map((row, i) => (i === index ? { ...row, price_adjustment: value } : row)))}
                />
              </Field>
              <label className="erpCheck">
                <input
                  type="checkbox"
                  checked={option.is_default}
                  onChange={(e) => setOptions((prev) => prev.map((row, i) => (i === index ? { ...row, is_default: e.target.checked } : row)))}
                />
                {T("По умолчанию", "Default", "Mặc định")}
              </label>
            </div>

            {option.operation_type !== "preference" ? (
              <>
                <h3 style={{ marginTop: 12 }}>{T("Компоненты рецепта", "Recipe components", "Thành phần công thức")}</h3>
                {option.components.map((component, ci) => {
                  const componentUnit = unitOf(state, component.product_id);
                  const unitHint = !component.product_id
                    ? null
                    : componentUnit ? (
                        <small className="erpCellSub erpModCompHint">
                          {T("Ед. изм.", "Unit", "Đơn vị")}: {unitLabel(componentUnit)}
                        </small>
                      ) : (
                        <small className="erpCellSub erpModCompHint">
                          <span className="erpBadge warn">
                            {T(
                              "выберите единицу в карточке продукта",
                              "choose a unit on the product card",
                              "chọn đơn vị trên thẻ sản phẩm",
                            )}
                          </span>
                        </small>
                      );
                  return (
                    <div key={component.id ?? `c-${index}-${ci}`} className="erpModComp">
                      <div className="erpModCompRow">
                        <Field label={T("Продукт", "Product", "Sản phẩm")}>
                          <IngredientPicker
                            state={state}
                            value={component.product_id}
                            onChange={(productId) =>
                              setOptions((prev) =>
                                prev.map((row, i) =>
                                  i === index
                                    ? {
                                        ...row,
                                        components: row.components.map((c, j) =>
                                          j === ci ? { ...c, product_id: productId, unit: unitOf(state, productId) } : c,
                                        ),
                                      }
                                    : row,
                                ),
                              )
                            }
                          />
                        </Field>
                        <Field label={T("Кол-во", "Qty", "SL")}>
                          {component.product_id ? (
                            <QtyInput
                              key={component.product_id}
                              base={componentUnit}
                              value={component.qty}
                              defaultSmall={
                                componentUnit !== "pcs" &&
                                component.qty != null &&
                                component.qty > 0 &&
                                component.qty < 1
                              }
                              onChange={(value) =>
                                setOptions((prev) =>
                                  prev.map((row, i) =>
                                    i === index
                                      ? {
                                          ...row,
                                          components: row.components.map((c, j) => (j === ci ? { ...c, qty: value } : c)),
                                        }
                                      : row,
                                  ),
                                )
                              }
                            />
                          ) : (
                            <span className="erpMuted erpModCompPlaceholder">
                              {T("сначала выберите продукт", "choose a product first", "chọn sản phẩm trước")}
                            </span>
                          )}
                        </Field>
                        <div className="erpModCompRemove">
                          <button
                            type="button"
                            className="erpBtn"
                            onClick={() =>
                              setOptions((prev) =>
                                prev.map((row, i) =>
                                  i === index ? { ...row, components: row.components.filter((_, j) => j !== ci) } : row,
                                ),
                              )
                            }
                          >
                            {T("Убрать компонент", "Remove component", "Xóa thành phần")}
                          </button>
                        </div>
                        {unitHint}
                      </div>
                      {(option.operation_type === "replace" || option.operation_type === "remove") && (
                        <Field label={T("Цель замены/удаления", "Replace/remove target", "Mục tiêu thay/gỡ")}>
                          <IngredientPicker
                            state={state}
                            value={component.replacement_target_product_id}
                            onChange={(productId) =>
                              setOptions((prev) =>
                                prev.map((row, i) =>
                                  i === index
                                    ? {
                                        ...row,
                                        components: row.components.map((c, j) =>
                                          j === ci ? { ...c, replacement_target_product_id: productId } : c,
                                        ),
                                      }
                                    : row,
                                ),
                              )
                            }
                          />
                        </Field>
                      )}
                    </div>
                  );
                })}
                <div className="erpActions">
                  <button
                    type="button"
                    className="erpBtn"
                    onClick={() =>
                      setOptions((prev) =>
                        prev.map((row, i) =>
                          i === index
                            ? { ...row, components: [...row.components, blankComponent((row.components.length + 1) * 10)] }
                            : row,
                        ),
                      )
                    }
                  >
                    + {T("Компонент", "Component", "Thành phần")}
                  </button>
                </div>
              </>
            ) : (
              <p className="erpHint">{T("Preference не меняет склад и себестоимость.", "Preference does not change stock or cost.", "Preference không đổi kho/giá vốn.")}</p>
            )}

            <div className="erpActions">
              <button type="button" className="erpBtn" onClick={() => setOptions((prev) => prev.filter((_, i) => i !== index))}>
                {T("Убрать опцию", "Remove option", "Xóa tuỳ chọn")}
              </button>
            </div>
          </div>
        ))}
        <div className="erpActions">
          <button type="button" className="erpBtn" onClick={() => setOptions((prev) => [...prev, blankOption((prev.length + 1) * 10)])}>
            + {T("Добавить опцию", "Add option", "Thêm tuỳ chọn")}
          </button>
        </div>
      </section>
    </MenuFormShell>
  );
}
