/**
 * Dynamic recipe costing with global modifier groups.
 * Reuses costLine / summarize — no second finance engine.
 *
 * Selected = FixedDishCost
 *   + ADD components
 *   + REPLACE new − REPLACE old
 *   − REMOVE components
 *   + PREFERENCE (cost 0 unless later linked)
 */

import {
  asMoney,
  buildCostContext,
  costLine,
  isPackaging,
  summarize,
  type CostContext,
  type CostLine,
  type CostProduct,
  type CostRecipe,
  type CostSummary,
  type ProductCostQuoteInput,
} from "./costing";
import {
  buildDishRecipeCostBlock,
  recipeCostSourceToMenuPriceSource,
  resolveRecipeCostSource,
  type DishRecipeCostBlock,
  type RecipeCostSourcePolicy,
  type RecipeCostWarning,
} from "./recipeCosting";
import type {
  ErpDish,
  ErpDishModifierGroupLink,
  ErpDishModifierOptionOverride,
  ErpModifierGroup,
  ErpModifierOperationType,
  ErpModifierOption,
  ErpModifierOptionComponent,
  ErpRspCostBase,
  ErpSettings,
} from "./types";

export type ModifierSelectionItem = {
  option_id: string;
  qty?: number;
};

/** POS / preview selection contract (Phase E). */
export type SelectedDishConfiguration = {
  dish_id: string;
  options: ModifierSelectionItem[];
};

export type ModifierCostMetricKey =
  | "base"
  | "default"
  | "minimum"
  | "maximum_included"
  | "maximum_configured"
  | "selected";

export type ModifierFoodWeight = {
  /** Net food weight in kg when all contributing lines are kg-based; otherwise null. */
  kg: number | null;
  complete: boolean;
};

export type DishModifierCostResult = {
  base: CostSummary;
  default: CostSummary;
  minimum: CostSummary;
  maximumIncluded: CostSummary;
  maximumConfigured: CostSummary;
  selected: CostSummary;
  /** Sum of effective price_adjustment × qty for the selected configuration. */
  selectedPriceAdjustment: number;
  weights: Record<ModifierCostMetricKey, ModifierFoodWeight>;
  /** Metric used for RSP / CM (resolved from dish.rsp_cost_base + heuristics). */
  rspCostBase: ErpRspCostBase;
  rspCost: CostSummary;
  costBlock: DishRecipeCostBlock;
  warnings: RecipeCostWarning[];
  /** Incomplete ≠ 0: true when the RSP metric summary is incomplete. */
  incomplete: boolean;
  missing: string[];
};

export type EffectiveModifierOption = ErpModifierOption & {
  effective_price_adjustment: number;
  effective_is_default: boolean;
  effective_is_available: boolean;
  effective_components: ErpModifierOptionComponent[];
};

export type EffectiveModifierGroup = {
  group: ErpModifierGroup;
  link: ErpDishModifierGroupLink;
  is_required: boolean;
  min_select: number;
  max_select: number | null;
  options: EffectiveModifierOption[];
};

type QtyMap = Map<string, number>;

function roundQty(value: number) {
  return Math.round(value * 1e6) / 1e6;
}

function selectionQty(item: ModifierSelectionItem): number {
  const qty = asMoney(item.qty);
  return qty != null && qty > 0 ? qty : 1;
}

export function resolveRspCostBase(
  dish: Pick<ErpDish, "rsp_cost_base" | "modifier_group_links"> | null | undefined,
  groups: EffectiveModifierGroup[],
): ErpRspCostBase {
  const explicit = dish?.rsp_cost_base;
  if (explicit === "default_cost" || explicit === "maximum_included_cost" || explicit === "selected_cost") {
    return explicit;
  }
  // Required free groups → plan for worst free included cost by default.
  const hasRequiredFree = groups.some(
    (g) =>
      g.is_required &&
      g.options.some((o) => o.effective_is_available && o.effective_price_adjustment === 0 && o.operation_type !== "preference"),
  );
  return hasRequiredFree ? "maximum_included_cost" : "default_cost";
}

export function effectiveModifierGroups(
  dish: Pick<ErpDish, "id" | "modifier_group_links" | "modifier_option_overrides">,
  catalog: ErpModifierGroup[],
): EffectiveModifierGroup[] {
  const byId = new Map(catalog.filter((g) => !g.archived_at && g.is_active).map((g) => [g.id, g]));
  const overrides = new Map((dish.modifier_option_overrides ?? []).map((o) => [o.option_id, o]));
  const links = [...(dish.modifier_group_links ?? [])]
    .filter((l) => l.is_active)
    .sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id));

  const out: EffectiveModifierGroup[] = [];
  for (const link of links) {
    const group = byId.get(link.group_id);
    if (!group) continue;
    const is_required = link.is_required ?? group.is_required;
    let min_select = link.min_select ?? group.min_select ?? 0;
    let max_select = link.max_select ?? group.max_select;
    if (group.selection_type === "single_select") {
      max_select = 1;
      if (min_select > 1) min_select = 1;
    }
    if (is_required && min_select < 1) min_select = 1;

    const options: EffectiveModifierOption[] = [...group.options]
      .filter((o) => !o.archived_at && o.is_active)
      .sort((a, b) => a.sort - b.sort || a.code.localeCompare(b.code))
      .map((option) => {
        const ov: ErpDishModifierOptionOverride | undefined = overrides.get(option.id);
        const available = ov?.is_available ?? true;
        const price = ov?.price_adjustment != null ? Number(ov.price_adjustment) : Number(option.price_adjustment ?? 0);
        const isDefault = ov?.is_default ?? option.is_default;
        const components = applyComponentOverrides(option.components ?? [], ov);
        return {
          ...option,
          effective_price_adjustment: Number.isFinite(price) ? price : 0,
          effective_is_default: Boolean(isDefault),
          effective_is_available: available !== false,
          effective_components: components,
        };
      })
      .filter((o) => o.effective_is_available);

    out.push({ group, link, is_required, min_select, max_select, options });
  }
  return out;
}

function applyComponentOverrides(
  components: ErpModifierOptionComponent[],
  ov: ErpDishModifierOptionOverride | undefined,
): ErpModifierOptionComponent[] {
  if (!ov) return components.map((c) => ({ ...c }));
  const qtyOv =
    ov.qty_overrides && typeof ov.qty_overrides === "object" && !Array.isArray(ov.qty_overrides)
      ? (ov.qty_overrides as Record<string, unknown>)
      : {};
  const compOv =
    ov.component_overrides && typeof ov.component_overrides === "object" && !Array.isArray(ov.component_overrides)
      ? (ov.component_overrides as Record<string, unknown>)
      : {};

  return components.map((c) => {
    const next = { ...c };
    const byId = qtyOv[c.id] ?? qtyOv[c.product_id];
    if (byId != null) {
      const q = asMoney(byId);
      if (q != null) next.qty = q;
    }
    const patch = compOv[c.id] ?? compOv[c.product_id];
    if (patch && typeof patch === "object" && !Array.isArray(patch)) {
      const row = patch as Record<string, unknown>;
      if (row.qty != null) {
        const q = asMoney(row.qty);
        if (q != null) next.qty = q;
      }
      if (typeof row.product_id === "string" && row.product_id) next.product_id = row.product_id;
      if (typeof row.operation_type === "string") {
        next.operation_type = row.operation_type as ErpModifierOperationType;
      }
      if (row.replacement_target_product_id === null) next.replacement_target_product_id = null;
      else if (typeof row.replacement_target_product_id === "string") {
        next.replacement_target_product_id = row.replacement_target_product_id;
      }
    }
    return next;
  });
}

function fixedQtyMap(dishLines: { product_id: string | null; qty?: unknown; net_qty?: unknown }[]): QtyMap {
  const map: QtyMap = new Map();
  for (const line of dishLines) {
    if (!line.product_id) continue;
    const qty = asMoney(line.qty ?? line.net_qty);
    if (qty == null) continue;
    map.set(line.product_id, roundQty((map.get(line.product_id) ?? 0) + qty));
  }
  return map;
}

function addQty(map: QtyMap, productId: string, qty: number) {
  const next = roundQty((map.get(productId) ?? 0) + qty);
  if (Math.abs(next) < 1e-12) map.delete(productId);
  else map.set(productId, next);
}

function componentOp(option: EffectiveModifierOption, component: ErpModifierOptionComponent): ErpModifierOperationType {
  return component.operation_type ?? option.operation_type;
}

/** Apply one option's components onto a mutable qty map (scaled by selection qty). */
export function applyOptionToQtyMap(map: QtyMap, option: EffectiveModifierOption, qty = 1) {
  if (!(qty > 0) || option.operation_type === "preference") return;
  for (const component of option.effective_components) {
    const op = componentOp(option, component);
    if (op === "preference") continue;
    const amount = roundQty(Number(component.qty) * qty);
    if (op === "add") {
      addQty(map, component.product_id, amount);
      continue;
    }
    if (op === "remove") {
      const target = component.replacement_target_product_id ?? component.product_id;
      addQty(map, target, -amount);
      continue;
    }
    if (op === "replace") {
      const oldId = component.replacement_target_product_id;
      if (oldId) addQty(map, oldId, -amount);
      addQty(map, component.product_id, amount);
    }
  }
}

export function qtyMapAfterSelection(
  dishLines: { product_id: string | null; qty?: unknown; net_qty?: unknown }[],
  groups: EffectiveModifierGroup[],
  selection: ModifierSelectionItem[],
): QtyMap {
  const map = fixedQtyMap(dishLines);
  const optionById = new Map<string, EffectiveModifierOption>();
  for (const g of groups) for (const o of g.options) optionById.set(o.id, o);
  for (const item of selection) {
    const option = optionById.get(item.option_id);
    if (!option) continue;
    applyOptionToQtyMap(map, option, selectionQty(item));
  }
  return map;
}

function costSummaryFromQtyMap(ctx: CostContext, map: QtyMap): CostSummary {
  const lines: CostLine[] = [];
  for (const [productId, qty] of map) {
    if (!(qty > 0)) continue;
    lines.push(costLine(ctx, productId, qty));
  }
  return summarize(lines);
}

function foodWeightFromQtyMap(ctx: CostContext, map: QtyMap): ModifierFoodWeight {
  let kg = 0;
  let complete = true;
  let any = false;
  for (const [productId, qty] of map) {
    if (!(qty > 0)) continue;
    const product = ctx.products.get(productId);
    if (!product) {
      complete = false;
      continue;
    }
    if (isPackaging(product.type)) continue;
    any = true;
    if (product.base_unit === "kg") kg += qty;
    else {
      // pcs/l without density/weight → weight incomplete (do not invent).
      complete = false;
    }
  }
  if (!any) return { kg: 0, complete: true };
  return { kg: complete ? roundQty(kg) : null, complete };
}

function defaultSelection(groups: EffectiveModifierGroup[]): ModifierSelectionItem[] {
  const selected: ModifierSelectionItem[] = [];
  for (const g of groups) {
    const defaults = g.options.filter((o) => o.effective_is_default);
    if (defaults.length) {
      const take =
        g.group.selection_type === "single_select" ? defaults.slice(0, 1) : defaults.slice(0, g.max_select ?? defaults.length);
      for (const o of take) selected.push({ option_id: o.id, qty: 1 });
      continue;
    }
    if (g.min_select > 0 && g.options.length) {
      // Fall back to first available options to satisfy min.
      for (const o of g.options.slice(0, g.min_select)) selected.push({ option_id: o.id, qty: 1 });
    }
  }
  return selected;
}

function optionDeltaCost(ctx: CostContext, dishLines: { product_id: string | null; qty?: unknown; net_qty?: unknown }[], option: EffectiveModifierOption): number | null {
  const base = fixedQtyMap(dishLines);
  const next = new Map(base);
  applyOptionToQtyMap(next, option, 1);
  const before = costSummaryFromQtyMap(ctx, base);
  const after = costSummaryFromQtyMap(ctx, next);
  if (before.totalCost == null || after.totalCost == null) return null;
  return after.totalCost - before.totalCost;
}

/** Cheapest valid selection meeting min/required (by recipe cost delta; incomplete options sort last). */
function minimumSelection(
  ctx: CostContext,
  dishLines: { product_id: string | null; qty?: unknown; net_qty?: unknown }[],
  groups: EffectiveModifierGroup[],
): ModifierSelectionItem[] {
  const selected: ModifierSelectionItem[] = [];
  for (const g of groups) {
    const need = g.min_select;
    if (need <= 0) continue;
    const ranked = [...g.options]
      .map((o) => ({ option: o, delta: optionDeltaCost(ctx, dishLines, o) }))
      .sort((a, b) => {
        if (a.delta == null && b.delta == null) return a.option.sort - b.option.sort;
        if (a.delta == null) return 1;
        if (b.delta == null) return -1;
        return a.delta - b.delta || a.option.sort - b.option.sort;
      });
    const limit = g.max_select ?? need;
    for (const row of ranked.slice(0, Math.min(need, limit))) {
      selected.push({ option_id: row.option.id, qty: 1 });
    }
  }
  return selected;
}

function maximumSelection(groups: EffectiveModifierGroup[], onlyFree: boolean): ModifierSelectionItem[] {
  const selected: ModifierSelectionItem[] = [];
  for (const g of groups) {
    const candidates = g.options.filter((o) => {
      if (o.operation_type === "preference") return !onlyFree;
      if (!onlyFree) return true;
      return o.effective_price_adjustment === 0;
    });
    if (!candidates.length) continue;
    const limit = g.max_select ?? (g.group.selection_type === "single_select" ? 1 : candidates.length);
    // Prefer higher cost impact for "maximum" — approximate by listing all up to max in sort order,
    // then for single_select pick the last (often the richest side) when only one slot.
    const take =
      g.group.selection_type === "single_select"
        ? candidates.slice(-1)
        : candidates.slice(0, Math.max(0, limit));
    for (const o of take) selected.push({ option_id: o.id, qty: 1 });
  }
  return selected;
}

function selectedPriceAdjustment(groups: EffectiveModifierGroup[], selection: ModifierSelectionItem[]): number {
  const byId = new Map<string, EffectiveModifierOption>();
  for (const g of groups) for (const o of g.options) byId.set(o.id, o);
  let sum = 0;
  for (const item of selection) {
    const option = byId.get(item.option_id);
    if (!option) continue;
    sum += option.effective_price_adjustment * selectionQty(item);
  }
  return roundQty(sum);
}

function pickRspSummary(result: Omit<DishModifierCostResult, "rspCost" | "rspCostBase" | "costBlock" | "warnings" | "incomplete" | "missing">, base: ErpRspCostBase): CostSummary {
  switch (base) {
    case "selected_cost":
      return result.selected;
    case "maximum_included_cost":
      return result.maximumIncluded;
    case "default_cost":
    default:
      return result.default;
  }
}

export function computeDishModifierCosts(opts: {
  dish: Pick<ErpDish, "id" | "lines" | "rsp_cost_base" | "modifier_group_links" | "modifier_option_overrides">;
  groups: ErpModifierGroup[];
  products: CostProduct[];
  recipes: CostRecipe[];
  selection?: ModifierSelectionItem[] | null;
  quotes?: Iterable<ProductCostQuoteInput>;
  settings?: Pick<ErpSettings, "recipe_cost_source"> | null;
  policy?: RecipeCostSourcePolicy;
}): DishModifierCostResult {
  const policy = opts.policy ?? resolveRecipeCostSource(opts.settings);
  const ctx = buildCostContext(opts.products, opts.recipes, {
    quotes: opts.quotes,
    priceSource: recipeCostSourceToMenuPriceSource(policy),
    explodeRecipes: true,
  });
  const effective = effectiveModifierGroups(opts.dish, opts.groups);
  const dishLines = opts.dish.lines ?? [];

  const baseMap = fixedQtyMap(dishLines);
  const defaultSel = defaultSelection(effective);
  const minSel = minimumSelection(ctx, dishLines, effective);
  const maxInclSel = maximumSelection(effective, true);
  const maxConfSel = maximumSelection(effective, false);
  const selectedSel = opts.selection ?? defaultSel;

  const metrics = {
    base: costSummaryFromQtyMap(ctx, baseMap),
    default: costSummaryFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, defaultSel)),
    minimum: costSummaryFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, minSel)),
    maximumIncluded: costSummaryFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, maxInclSel)),
    maximumConfigured: costSummaryFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, maxConfSel)),
    selected: costSummaryFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, selectedSel)),
    selectedPriceAdjustment: selectedPriceAdjustment(effective, selectedSel),
    weights: {
      base: foodWeightFromQtyMap(ctx, baseMap),
      default: foodWeightFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, defaultSel)),
      minimum: foodWeightFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, minSel)),
      maximum_included: foodWeightFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, maxInclSel)),
      maximum_configured: foodWeightFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, maxConfSel)),
      selected: foodWeightFromQtyMap(ctx, qtyMapAfterSelection(dishLines, effective, selectedSel)),
    } satisfies Record<ModifierCostMetricKey, ModifierFoodWeight>,
  };

  const rspCostBase = resolveRspCostBase(opts.dish, effective);
  const rspCost = pickRspSummary(metrics, rspCostBase);
  const warnings: RecipeCostWarning[] = [];
  if (!rspCost.complete) warnings.push("missing_ingredient_cost");
  const costBlock = buildDishRecipeCostBlock({ summary: rspCost, policy });

  return {
    ...metrics,
    rspCostBase,
    rspCost,
    costBlock,
    warnings: [...new Set([...warnings, ...costBlock.warnings])],
    incomplete: !rspCost.complete,
    missing: rspCost.missing,
  };
}

/**
 * Extend a fixed dish cost block with optional modifier selection context.
 * When no groups are attached, returns the original block unchanged (regression-safe).
 */
export function buildDishRecipeCostBlockWithModifiers(opts: {
  summary: CostSummary;
  policy: RecipeCostSourcePolicy;
  dish?: Pick<ErpDish, "id" | "lines" | "rsp_cost_base" | "modifier_group_links" | "modifier_option_overrides">;
  groups?: ErpModifierGroup[];
  products?: CostProduct[];
  recipes?: CostRecipe[];
  selection?: ModifierSelectionItem[] | null;
  quotes?: Iterable<ProductCostQuoteInput>;
  settings?: Pick<ErpSettings, "recipe_cost_source"> | null;
  lineViews?: DishRecipeCostBlock["lines"];
  pendingVatProductIds?: Set<string>;
}): DishRecipeCostBlock & { modifierCosts?: DishModifierCostResult } {
  const base = buildDishRecipeCostBlock({
    summary: opts.summary,
    policy: opts.policy,
    lineViews: opts.lineViews,
    pendingVatProductIds: opts.pendingVatProductIds,
  });
  if (!opts.dish || !opts.groups?.length || !opts.products || !opts.recipes) return base;
  if (!(opts.dish.modifier_group_links ?? []).some((l) => l.is_active)) return base;

  const modifierCosts = computeDishModifierCosts({
    dish: opts.dish,
    groups: opts.groups,
    products: opts.products,
    recipes: opts.recipes,
    selection: opts.selection,
    quotes: opts.quotes,
    settings: opts.settings,
    policy: opts.policy,
  });
  return {
    ...modifierCosts.costBlock,
    modifierCosts,
  };
}

/**
 * Map catalog selection → sales BOM modifiers jsonb shape consumed by erp_sales_bom_explode.
 * preference is included for audit; explode should no-op stock for it (Phase E SQL).
 */
export function selectionToSalesModifiers(
  groups: EffectiveModifierGroup[],
  selection: ModifierSelectionItem[],
): Array<Record<string, unknown>> {
  const byId = new Map<string, EffectiveModifierOption>();
  for (const g of groups) for (const o of g.options) byId.set(o.id, o);
  const out: Array<Record<string, unknown>> = [];
  for (const item of selection) {
    const option = byId.get(item.option_id);
    if (!option) continue;
    const qty = selectionQty(item);
    const op = option.operation_type;
    if (op === "preference") {
      out.push({
        op: "preference",
        option_id: option.id,
        qty,
        name: option.name_en,
      });
      continue;
    }
    for (const component of option.effective_components) {
      const componentOperation = componentOp(option, component);
      if (componentOperation === "preference") continue;
      const amount = roundQty(Number(component.qty) * qty);
      if (componentOperation === "add") {
        out.push({
          op: "add",
          option_id: option.id,
          product_id: component.product_id,
          qty: amount,
        });
      } else if (componentOperation === "remove") {
        out.push({
          op: "exclude",
          option_id: option.id,
          product_id: component.replacement_target_product_id ?? component.product_id,
          qty: amount,
        });
      } else if (componentOperation === "replace") {
        out.push({
          op: "replace",
          option_id: option.id,
          from_product_id: component.replacement_target_product_id,
          to_product_id: component.product_id,
          qty: amount,
        });
      }
    }
  }
  return out;
}

/** Client/server shared validation of min/max/required (mirrors SQL rpc semantics). */
export function validateModifierSelection(
  groups: EffectiveModifierGroup[],
  selection: ModifierSelectionItem[],
): { ok: boolean; errors: Array<{ code: string; group_id?: string; option_id?: string; min?: number; max?: number; selected?: number }> } {
  const errors: Array<{ code: string; group_id?: string; option_id?: string; min?: number; max?: number; selected?: number }> = [];
  const selectedByGroup = new Map<string, number>();
  const seen = new Set<string>();
  const optionGroup = new Map<string, EffectiveModifierGroup>();
  const optionById = new Map<string, EffectiveModifierOption>();
  for (const g of groups) {
    for (const o of g.options) {
      optionGroup.set(o.id, g);
      optionById.set(o.id, o);
    }
  }

  for (const item of selection) {
    if (seen.has(item.option_id)) {
      errors.push({ code: "duplicate_option", option_id: item.option_id });
      continue;
    }
    seen.add(item.option_id);
    const option = optionById.get(item.option_id);
    const group = optionGroup.get(item.option_id);
    if (!option || !group) {
      errors.push({ code: "unknown_option", option_id: item.option_id });
      continue;
    }
    const qty = selectionQty(item);
    if (option.max_quantity != null && qty > option.max_quantity) {
      errors.push({ code: "qty_above_max", option_id: option.id, max: option.max_quantity });
    }
    selectedByGroup.set(group.group.id, (selectedByGroup.get(group.group.id) ?? 0) + qty);
  }

  for (const g of groups) {
    const count = selectedByGroup.get(g.group.id) ?? 0;
    if (g.is_required && count < Math.max(g.min_select, 1)) {
      errors.push({ code: "required_group", group_id: g.group.id, min: Math.max(g.min_select, 1), selected: count });
    } else if (count < g.min_select) {
      errors.push({ code: "below_min", group_id: g.group.id, min: g.min_select, selected: count });
    }
    if (g.max_select != null && count > g.max_select) {
      errors.push({ code: "above_max", group_id: g.group.id, max: g.max_select, selected: count });
    }
  }

  return { ok: errors.length === 0, errors };
}
