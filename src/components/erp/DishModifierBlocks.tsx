"use client";

import { useMemo, useState } from "react";
import type { CostProduct, CostRecipe } from "@/lib/erp/costing";
import {
  computeDishModifierCosts,
  effectiveModifierGroups,
  validateModifierSelection,
  type ModifierSelectionItem,
} from "@/lib/erp/modifierCosting";
import type {
  ErpDish,
  ErpDishModifierGroupLink,
  ErpDishModifierOptionOverride,
  ErpModifierGroup,
  ErpRspCostBase,
  ErpSettings,
  ErpState,
} from "@/lib/erp/types";
import { MENU_HREFS } from "./menuNav";
import { Field, NavLink, pct, T, vnd } from "./ui";

export type DishModifierLinkDraft = {
  group_id: string;
  sort: number;
  is_active: boolean;
  is_required: boolean | null;
  min_select: number | null;
  max_select: number | null;
  option_overrides: Array<{
    option_id: string;
    is_available: boolean | null;
    price_adjustment: number | null;
    is_default: boolean | null;
  }>;
};

type Props = {
  state: ErpState;
  dishId?: string | null;
  dishLines: ErpDish["lines"];
  links: DishModifierLinkDraft[];
  rspCostBase: ErpRspCostBase | null;
  salePrice: number | null;
  onLinksChange: (links: DishModifierLinkDraft[]) => void;
  onRspCostBaseChange: (value: ErpRspCostBase | null) => void;
  products: CostProduct[];
  recipes: CostRecipe[];
  settings: Pick<ErpSettings, "recipe_cost_source">;
};

function groupLabel(group: ErpModifierGroup): string {
  return String(group.names?.ru || "").trim() || group.name_en || group.name_vn || group.code;
}

function optionLabel(option: ErpModifierGroup["options"][number]): string {
  return String(option.names?.ru || "").trim() || option.name_en || option.name_vn || option.code;
}

export function linksFromDish(
  dish: ErpDish | null | undefined,
  catalog?: ErpModifierGroup[],
): DishModifierLinkDraft[] {
  const overrides = dish?.modifier_option_overrides ?? [];
  const optionGroup = new Map<string, string>();
  for (const group of catalog ?? []) {
    for (const option of group.options ?? []) optionGroup.set(option.id, group.id);
  }
  return [...(dish?.modifier_group_links ?? [])]
    .filter((l) => l.is_active)
    .sort((a, b) => a.sort - b.sort)
    .map((link) => ({
      group_id: link.group_id,
      sort: link.sort,
      is_active: link.is_active,
      is_required: link.is_required,
      min_select: link.min_select,
      max_select: link.max_select,
      option_overrides: overrides
        .filter((o) => !optionGroup.size || optionGroup.get(o.option_id) === link.group_id)
        .map((o) => ({
          option_id: o.option_id,
          is_available: o.is_available,
          price_adjustment: o.price_adjustment,
          is_default: o.is_default,
        })),
    }));
}

/** Keep only overrides whose options belong to the linked groups. */
export function sanitizeLinkOverrides(
  links: DishModifierLinkDraft[],
  catalog: ErpModifierGroup[],
): DishModifierLinkDraft[] {
  const optionsByGroup = new Map(catalog.map((g) => [g.id, new Set(g.options.map((o) => o.id))]));
  return links.map((link) => ({
    ...link,
    option_overrides: link.option_overrides.filter((o) => optionsByGroup.get(link.group_id)?.has(o.option_id)),
  }));
}

export function DishModifierBlocks({
  state,
  dishId,
  dishLines,
  links,
  rspCostBase,
  salePrice,
  onLinksChange,
  onRspCostBaseChange,
  products,
  recipes,
  settings,
}: Props) {
  const catalog = useMemo(() => (state.modifierGroups ?? []).filter((g) => !g.archived_at && g.is_active), [state.modifierGroups]);
  const catalogById = useMemo(() => new Map(catalog.map((g) => [g.id, g])), [catalog]);
  const attachedIds = new Set(links.map((l) => l.group_id));
  const availableToAttach = catalog.filter((g) => !attachedIds.has(g.id));

  const dishStub: ErpDish = useMemo(
    () => ({
      id: dishId ?? "draft",
      code: "",
      name_en: "",
      name_vn: "",
      category_id: null,
      sale_price: salePrice,
      vat_rate: null,
      note: null,
      archived_at: null,
      rsp_cost_base: rspCostBase,
      lines: dishLines,
      channel_prices: [],
      modifier_group_links: links.map(
        (l, i): ErpDishModifierGroupLink => ({
          id: `draft-link-${i}`,
          dish_id: dishId ?? "draft",
          group_id: l.group_id,
          sort: l.sort,
          is_active: l.is_active,
          is_required: l.is_required,
          min_select: l.min_select,
          max_select: l.max_select,
        }),
      ),
      modifier_option_overrides: links.flatMap(
        (l): ErpDishModifierOptionOverride[] =>
          l.option_overrides.map((o, i) => ({
            id: `draft-ov-${l.group_id}-${i}`,
            dish_id: dishId ?? "draft",
            option_id: o.option_id,
            is_available: o.is_available,
            price_adjustment: o.price_adjustment,
            is_default: o.is_default,
            qty_overrides: {},
            component_overrides: {},
          })),
      ),
    }),
    [dishId, dishLines, links, rspCostBase, salePrice],
  );

  const effective = useMemo(() => effectiveModifierGroups(dishStub, catalog), [dishStub, catalog]);
  const [selection, setSelection] = useState<ModifierSelectionItem[]>([]);

  const costs = useMemo(
    () =>
      computeDishModifierCosts({
        dish: dishStub,
        groups: catalog,
        products,
        recipes,
        selection: selection.length ? selection : null,
        settings,
      }),
    [dishStub, catalog, products, recipes, selection, settings],
  );

  const validation = useMemo(() => validateModifierSelection(effective, selection.length ? selection : []), [effective, selection]);

  const setGroupSelection = (groupId: string, optionId: string | null) => {
    const group = effective.find((g) => g.group.id === groupId);
    if (!group) return;
    const without = selection.filter((s) => !group.options.some((o) => o.id === s.option_id));
    if (!optionId) {
      setSelection(without);
      return;
    }
    if (group.group.selection_type === "single_select") {
      setSelection([...without, { option_id: optionId, qty: 1 }]);
      return;
    }
    setSelection([...without, { option_id: optionId, qty: 1 }]);
  };

  const selectedInGroup = (groupId: string) => {
    const group = effective.find((g) => g.group.id === groupId);
    if (!group) return new Set<string>();
    return new Set(selection.filter((s) => group.options.some((o) => o.id === s.option_id)).map((s) => s.option_id));
  };

  return (
    <>
      <section className="erpCard" data-testid="dish-modifier-groups">
        <h2>{T("Группы модификаторов", "Modifier Groups", "Nhóm tuỳ chọn")}</h2>
        <p className="erpHint">
          {T(
            "Глобальные группы из каталога. Override на блюде не меняет саму группу.",
            "Global catalog groups. Dish overrides do not mutate the shared group.",
            "Nhóm catalogue toàn cục. Override trên món không sửa nhóm chung.",
          )}{" "}
          <NavLink href={MENU_HREFS.modifierGroups} className="erpLink">
            {T("Открыть каталог", "Open catalog", "Mở catalogue")}
          </NavLink>
        </p>

        {links.length ? (
          <div className="erpTableWrap scroll">
            <table className="erpTable stack">
              <thead>
                <tr>
                  <th>{T("Группа", "Group", "Nhóm")}</th>
                  <th>{T("Источник", "Source", "Nguồn")}</th>
                  <th>{T("Effective", "Effective", "Effective")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {links.map((link, index) => {
                  const group = catalogById.get(link.group_id);
                  if (!group) return null;
                  const effReq = link.is_required ?? group.is_required;
                  const effMin = link.min_select ?? group.min_select;
                  const effMax = link.max_select ?? group.max_select;
                  return (
                    <tr key={link.group_id}>
                      <td className="main">{groupLabel(group)}</td>
                      <td>
                        <span className="erpBadge">Global</span>
                        {link.is_required != null || link.min_select != null || link.max_select != null ? (
                          <span className="erpBadge warn" style={{ marginLeft: 6 }}>
                            Override
                          </span>
                        ) : null}
                      </td>
                      <td>
                        {effReq ? T("обяз.", "req.", "bb") : T("опц.", "opt.", "tuỳ")} · min {effMin}
                        {effMax != null ? ` · max ${effMax}` : ""}
                      </td>
                      <td className="num">
                        <button
                          type="button"
                          className="erpIconBtn"
                          aria-label={T("Отвязать", "Detach", "Gỡ")}
                          onClick={() => onLinksChange(links.filter((_, i) => i !== index))}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="erpHint">{T("К блюду ещё не привязаны группы.", "No groups attached to this dish yet.", "Món chưa gắn nhóm nào.")}</p>
        )}

        <div className="erpActions">
          <select
            defaultValue=""
            onChange={(e) => {
              const groupId = e.target.value;
              e.target.value = "";
              if (!groupId) return;
              onLinksChange([
                ...links,
                {
                  group_id: groupId,
                  sort: (links.length + 1) * 10,
                  is_active: true,
                  is_required: null,
                  min_select: null,
                  max_select: null,
                  option_overrides: [],
                },
              ]);
            }}
          >
            <option value="">{T("+ Привязать группу", "+ Attach group", "+ Gắn nhóm")}</option>
            {availableToAttach.map((g) => (
              <option key={g.id} value={g.id}>
                {groupLabel(g)}
              </option>
            ))}
          </select>
          <NavLink href={`${MENU_HREFS.modifierGroups}/new`} className="erpBtn">
            {T("Создать группу", "Create group", "Tạo nhóm")}
          </NavLink>
        </div>

        <div className="erpGrid two" style={{ marginTop: 12 }}>
          <Field
            label={T("База RSP / CM", "RSP / CM cost base", "Cơ sở RSP / CM")}
            hint={T(
              "Какая себестоимость кормит рекомендуемую цену и CM. Не дублирует НДС/комиссию.",
              "Which cost feeds recommended price and CM. Does not duplicate VAT/commission.",
              "Giá vốn nào nuôi RSP/CM. Không nhân đôi VAT/hoa hồng.",
            )}
          >
            <select
              value={rspCostBase ?? ""}
              onChange={(e) => {
                const value = e.target.value;
                onRspCostBaseChange(
                  value === "default_cost" || value === "maximum_included_cost" || value === "selected_cost"
                    ? value
                    : null,
                );
              }}
              data-testid="dish-rsp-cost-base"
            >
              <option value="">{T("Авто (по правилам)", "Auto (by rules)", "Tự động")}</option>
              <option value="default_cost">{T("Default cost", "Default cost", "Default cost")}</option>
              <option value="maximum_included_cost">{T("Maximum included cost", "Maximum included cost", "Maximum included cost")}</option>
              <option value="selected_cost">{T("Selected cost", "Selected cost", "Selected cost")}</option>
            </select>
          </Field>
        </div>
      </section>

      {effective.length ? (
        <section className="erpCard" data-testid="dish-recipe-cost-preview">
          <h2>{T("Превью себестоимости", "Recipe Cost Preview", "Xem trước giá vốn")}</h2>
          <p className="erpHint">
            {T(
              "Выбор как у кассира: Selected Cost / цена / вес / CM меняются live. Incomplete ≠ 0.",
              "Cashier-like selection: Selected Cost / price / weight / CM update live. Incomplete ≠ 0.",
              "Chọn như thu ngân: Selected Cost / giá / khối lượng / CM cập nhật live.",
            )}
          </p>

          {effective.map((g) => {
            const selected = selectedInGroup(g.group.id);
            return (
              <div key={g.group.id} style={{ marginBottom: 12 }}>
                <strong>{groupLabel(g.group)}</strong>
                <div className="erpRow" style={{ flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                  {g.options.map((option) => {
                    const active = selected.has(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        className={`erpBtn${active ? " primary" : ""}`}
                        onClick={() => setGroupSelection(g.group.id, active && !g.is_required ? null : option.id)}
                      >
                        {optionLabel(option)}
                        {option.effective_price_adjustment
                          ? ` · +${vnd(option.effective_price_adjustment)}`
                          : ` · ${T("бесплатно", "free", "miễn phí")}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {!validation.ok ? (
            <div className="erpNotice warn">
              <strong>{T("Конфигурация неполная", "Configuration incomplete", "Cấu hình chưa đủ")}</strong>
              <ul>
                {validation.errors.map((err, i) => (
                  <li key={`${err.code}-${i}`}>{err.code}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="erpKpis">
            <div className="erpKpi">
              <span>Base</span>
              <strong>{costs.base.totalCost == null ? T("неполная", "incomplete", "chưa đủ") : vnd(costs.base.totalCost)}</strong>
            </div>
            <div className="erpKpi">
              <span>Default</span>
              <strong>{costs.default.totalCost == null ? T("неполная", "incomplete", "chưa đủ") : vnd(costs.default.totalCost)}</strong>
            </div>
            <div className="erpKpi">
              <span>Min</span>
              <strong>{costs.minimum.totalCost == null ? T("неполная", "incomplete", "chưa đủ") : vnd(costs.minimum.totalCost)}</strong>
            </div>
            <div className="erpKpi">
              <span>Max included</span>
              <strong>
                {costs.maximumIncluded.totalCost == null
                  ? T("неполная", "incomplete", "chưa đủ")
                  : vnd(costs.maximumIncluded.totalCost)}
              </strong>
            </div>
            <div className="erpKpi">
              <span>Max configured</span>
              <strong>
                {costs.maximumConfigured.totalCost == null
                  ? T("неполная", "incomplete", "chưa đủ")
                  : vnd(costs.maximumConfigured.totalCost)}
              </strong>
            </div>
            <div className="erpKpi main">
              <span>Selected</span>
              <strong>
                {costs.selected.totalCost == null ? T("неполная", "incomplete", "chưa đủ") : vnd(costs.selected.totalCost)}
              </strong>
            </div>
            <div className="erpKpi">
              <span>{T("Цена продажи", "Sale price", "Giá bán")}</span>
              <strong>
                {vnd(salePrice == null ? null : salePrice + costs.selectedPriceAdjustment)}
                {costs.selectedPriceAdjustment ? ` (+${vnd(costs.selectedPriceAdjustment)})` : ""}
              </strong>
            </div>
            <div className="erpKpi">
              <span>{T("Вес (food)", "Weight (food)", "Khối lượng (food)")}</span>
              <strong>
                {costs.weights.selected.kg == null
                  ? T("н/д", "n/a", "n/a")
                  : `${costs.weights.selected.kg.toFixed(3)} kg`}
              </strong>
            </div>
            <div className="erpKpi">
              <span>RSP base</span>
              <strong>{costs.rspCostBase}</strong>
            </div>
            <div className="erpKpi">
              <span>{T("Полнота", "Completeness", "Độ đầy đủ")}</span>
              <strong>
                {costs.incomplete ? (
                  <span className="erpBadge warn">Missing Cost</span>
                ) : (
                  <span className="erpBadge ok">{T("полная", "complete", "đầy đủ")}</span>
                )}
              </strong>
            </div>
            {salePrice != null && costs.rspCost.totalCost != null ? (
              <div className="erpKpi">
                <span>Food cost %</span>
                <strong>{pct((costs.rspCost.foodCost! / salePrice) * 100)}</strong>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  );
}

/** Snapshot payload extras for Phase D. */
export function modifierSnapshotFields(costs: ReturnType<typeof computeDishModifierCosts>, selection: ModifierSelectionItem[]) {
  return {
    modifier_selection: selection,
    modifier_costs: {
      base: costs.base.totalCost,
      default: costs.default.totalCost,
      minimum: costs.minimum.totalCost,
      maximum_included: costs.maximumIncluded.totalCost,
      maximum_configured: costs.maximumConfigured.totalCost,
      selected: costs.selected.totalCost,
      rsp_cost_base: costs.rspCostBase,
      rsp_cost: costs.rspCost.totalCost,
      incomplete: costs.incomplete,
    },
  };
}
