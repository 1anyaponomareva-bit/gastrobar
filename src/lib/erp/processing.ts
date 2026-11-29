import { allocateCostShares, type ProcessingCostAllocMode } from "./processingCost";
import { PROCESSING_LIST_PATH, processingDocPath } from "./publicPath";
import type { ErpDish, ErpDocument, ErpDocumentLine, ErpRecipe, ErpRecipeLine } from "./types";

export { PROCESSING_LIST_PATH, processingDocPath };
export const PROCESSING_NEW_HREF = `${PROCESSING_LIST_PATH}/new`;

const round6 = (value: number) => Math.round(value * 1e6) / 1e6;

type QtyLine = { product_id: string | null; qty: number | null };

export type ProcessingComposition = {
  recipeId: string | null;
  source: "recipe" | "dish" | null;
  yieldQty: number | null;
  lines: ErpDocumentLine[];
};

export type ProcessingRecipe = Pick<ErpRecipe, "id" | "product_id" | "status" | "yield_qty" | "lines">;
export type ProcessingDish = Pick<ErpDish, "id" | "lines">;

export type ProcessingOutputLine = ErpDocumentLine & {
  line_kind: "output";
  cost_share_pct?: number | null;
};

export function activeRecipeForProduct(recipes: readonly ProcessingRecipe[], productId: string | null | undefined): ProcessingRecipe | null {
  if (!productId) return null;
  return recipes.find((recipe) => recipe.product_id === productId && recipe.status === "active") ?? null;
}

export function isOutputLine(line: Pick<ErpDocumentLine, "line_kind"> | null | undefined): boolean {
  return String(line?.line_kind || "input") === "output";
}

export function isInputLine(line: Pick<ErpDocumentLine, "line_kind"> | null | undefined): boolean {
  return !isOutputLine(line);
}

export function splitProcessingLines(lines: readonly ErpDocumentLine[] | null | undefined): {
  inputs: ErpDocumentLine[];
  outputs: ErpDocumentLine[];
} {
  const list = lines ?? [];
  return {
    inputs: list.filter(isInputLine),
    outputs: list.filter(isOutputLine),
  };
}

/** Legacy single-output docs only store header fields — synthesize an output line for the editor. */
export function ensureProcessingOutputs(doc: ErpDocument): ErpDocumentLine[] {
  const { inputs, outputs } = splitProcessingLines(doc.lines);
  if (outputs.length) return [...inputs, ...outputs];
  if (doc.output_product_id) {
    return [
      ...inputs,
      {
        product_id: doc.output_product_id,
        qty: doc.output_qty ?? doc.plan_output_qty ?? 0,
        planned_qty: doc.plan_output_qty ?? null,
        line_kind: "output",
        cost_share_pct: 100,
      },
    ];
  }
  return [
    ...inputs,
    { product_id: "", qty: 0, planned_qty: null, line_kind: "output", cost_share_pct: 100 },
  ];
}

/** Keep header output_* in sync with the first output line (list views + legacy post path). */
export function syncProductionHeader(
  doc: ErpDocument,
  unitOf?: (productId: string | null | undefined) => string | null | undefined,
): ErpDocument {
  const { inputs, outputs } = splitProcessingLines(doc.lines);
  const primary = outputs.find((line) => line.product_id) ?? outputs[0] ?? null;
  const mode = (doc.cost_alloc_mode === "manual" ? "manual" : "mass") as ProcessingCostAllocMode;
  const shares = allocateCostShares(
    outputs.map((line) => ({
      product_id: line.product_id,
      qty: line.qty,
      unit: unitOf?.(line.product_id) ?? null,
      cost_share_pct: line.cost_share_pct,
    })),
    mode,
  );
  const nextOutputs = outputs.map((line, index) => ({
    ...line,
    line_kind: "output" as const,
    cost_share_pct: mode === "manual" && line.cost_share_pct != null ? line.cost_share_pct : shares[index] ?? 0,
  }));
  if (mode === "mass") {
    // Always refresh mass shares so UI stays accurate when qty changes.
    nextOutputs.forEach((line, index) => {
      line.cost_share_pct = shares[index] ?? 0;
    });
  }
  const qty = primary?.qty && primary.qty > 0 ? primary.qty : null;
  const unit = primary?.product_id ? unitOf?.(primary.product_id) : null;
  return {
    ...doc,
    cost_alloc_mode: mode,
    output_product_id: primary?.product_id || null,
    plan_output_qty: qty,
    output_qty: qty,
    output_pieces: unit === "pcs" && qty != null ? Math.round(qty) : doc.output_pieces ?? null,
    recipe_id: doc.recipe_id ?? null,
    lines: [...inputs.map((line) => ({ ...line, line_kind: line.line_kind ?? "input" })), ...nextOutputs],
  };
}

function scaleLines(lines: readonly QtyLine[], yieldQty: number | null, outputQty: number | null): ErpDocumentLine[] {
  const factor = outputQty && yieldQty ? outputQty / yieldQty : 1;
  return lines
    .filter((line): line is QtyLine & { product_id: string; qty: number } => Boolean(line.product_id && line.qty && line.qty > 0))
    .map((line) => {
      const planned = round6(line.qty * factor);
      return { product_id: line.product_id, planned_qty: planned, qty: planned, line_kind: "input" as const };
    });
}

function recipeQtyLines(recipe: ProcessingRecipe): QtyLine[] {
  return recipe.lines.map((line: ErpRecipeLine) => ({ product_id: line.product_id, qty: line.qty }));
}

/**
 * Current tech-card composition for a processing document: active prep recipe, else dish
 * lines. One card level only — nested preps stay as their own product ids (warehouse SKUs).
 * Names are not stored — the UI reads live catalog names by product id.
 */
export function processingComposition(input: {
  recipes: readonly ProcessingRecipe[];
  dishes?: readonly ProcessingDish[];
  outputId: string | null | undefined;
  outputQty: number | null | undefined;
}): ProcessingComposition {
  const empty: ProcessingComposition = { recipeId: null, source: null, yieldQty: null, lines: [] };
  if (!input.outputId) return empty;
  const recipe = activeRecipeForProduct(input.recipes, input.outputId);
  if (recipe) {
    return {
      recipeId: recipe.id,
      source: "recipe",
      yieldQty: recipe.yield_qty,
      lines: scaleLines(recipeQtyLines(recipe), recipe.yield_qty, input.outputQty ?? recipe.yield_qty),
    };
  }
  const dish = input.dishes?.find((item) => item.id === input.outputId);
  if (dish) {
    const yieldQty = 1;
    return {
      recipeId: null,
      source: "dish",
      yieldQty,
      lines: scaleLines(
        dish.lines.map((line) => ({ product_id: line.product_id, qty: line.qty })),
        yieldQty,
        input.outputQty ?? yieldQty,
      ),
    };
  }
  return empty;
}
