/**
 * POS / inventory selection contract for dish modifiers.
 * Maps to existing sales `modifiers` jsonb for erp_sales_bom_explode.
 * No full POS UI in this delivery — contracts + validate + explode preference only.
 */

import {
  effectiveModifierGroups,
  selectionToSalesModifiers,
  validateModifierSelection,
  type ModifierSelectionItem,
  type SelectedDishConfiguration,
} from "./modifierCosting";
import type { ErpDish, ErpModifierGroup } from "./types";

export type { ModifierSelectionItem, SelectedDishConfiguration };

export function buildSelectedDishConfiguration(
  dishId: string,
  options: ModifierSelectionItem[],
): SelectedDishConfiguration {
  return { dish_id: dishId, options };
}

/** Resolve catalog + dish overrides → sales BOM modifiers jsonb. */
export function configurationToSalesModifiers(
  dish: Pick<ErpDish, "id" | "modifier_group_links" | "modifier_option_overrides">,
  catalog: ErpModifierGroup[],
  configuration: SelectedDishConfiguration,
): {
  ok: boolean;
  errors: ReturnType<typeof validateModifierSelection>["errors"];
  modifiers: Array<Record<string, unknown>>;
} {
  const groups = effectiveModifierGroups(dish, catalog);
  const validation = validateModifierSelection(groups, configuration.options);
  return {
    ok: validation.ok,
    errors: validation.errors,
    modifiers: selectionToSalesModifiers(groups, configuration.options),
  };
}
