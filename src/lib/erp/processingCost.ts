/** Mass balance and cost allocation for multi-output processing documents. */

export type ProcessingCostAllocMode = "mass" | "manual";

export type MassUnitFamily = "mass" | "volume" | "count" | "other";

export type ProcessingQtyLine = {
  product_id?: string | null;
  qty: number;
  /** Base unit of the product (kg, l, pcs, …). */
  unit?: string | null;
  /** Optional explicit mass in kg for mixed-unit docs. */
  mass_kg?: number | null;
  cost_share_pct?: number | null;
};

const round = (value: number, digits = 6) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export function unitFamily(unit: string | null | undefined): MassUnitFamily {
  const u = String(unit || "").trim().toLowerCase();
  if (u === "kg" || u === "g") return "mass";
  if (u === "l" || u === "ml") return "volume";
  if (u === "pcs" || u === "egg" || u === "pack") return "count";
  return "other";
}

/** Convert qty to kg when unit is mass; otherwise null (not comparable by mass). */
export function qtyAsKg(qty: number, unit: string | null | undefined, massKg?: number | null): number | null {
  if (massKg != null && Number.isFinite(massKg) && massKg >= 0) return massKg;
  if (!Number.isFinite(qty) || qty < 0) return null;
  const u = String(unit || "").trim().toLowerCase();
  if (u === "kg") return qty;
  if (u === "g") return qty / 1000;
  return null;
}

export function linesMassKg(lines: readonly ProcessingQtyLine[]): { totalKg: number | null; comparable: boolean } {
  let total = 0;
  let any = false;
  for (const line of lines) {
    if (!(line.qty > 0) && !(line.mass_kg != null && line.mass_kg > 0)) continue;
    const kg = qtyAsKg(line.qty, line.unit, line.mass_kg);
    if (kg == null) return { totalKg: null, comparable: false };
    total += kg;
    any = true;
  }
  if (!any) return { totalKg: 0, comparable: true };
  return { totalKg: round(total, 6), comparable: true };
}

export type ProcessingWasteSummary = {
  /** True when every positive input/output line is mass-compatible. */
  massComparable: boolean;
  inputKg: number | null;
  outputKg: number | null;
  wasteKg: number | null;
  wastePct: number | null;
  yieldPct: number | null;
  /** Outputs heavier than inputs — may be water/spice addition, not an error. */
  outputExceedsInput: boolean;
};

export function processingWasteSummary(
  inputs: readonly ProcessingQtyLine[],
  outputs: readonly ProcessingQtyLine[],
): ProcessingWasteSummary {
  const inMass = linesMassKg(inputs);
  const outMass = linesMassKg(outputs);
  const massComparable = inMass.comparable && outMass.comparable;
  if (!massComparable || inMass.totalKg == null || outMass.totalKg == null) {
    return {
      massComparable: false,
      inputKg: inMass.comparable ? inMass.totalKg : null,
      outputKg: outMass.comparable ? outMass.totalKg : null,
      wasteKg: null,
      wastePct: null,
      yieldPct: null,
      outputExceedsInput: false,
    };
  }
  const wasteKg = round(inMass.totalKg - outMass.totalKg, 6);
  const outputExceedsInput = wasteKg < -1e-9;
  const wastePct = inMass.totalKg > 0 && !outputExceedsInput ? round((Math.max(0, wasteKg) / inMass.totalKg) * 100, 4) : null;
  const yieldPct = inMass.totalKg > 0 ? round((outMass.totalKg / inMass.totalKg) * 100, 4) : null;
  return {
    massComparable: true,
    inputKg: inMass.totalKg,
    outputKg: outMass.totalKg,
    wasteKg: outputExceedsInput ? 0 : Math.max(0, wasteKg),
    wastePct,
    yieldPct,
    outputExceedsInput,
  };
}

/**
 * Allocate 100% cost shares across outputs.
 * Mass mode: proportional to mass (kg); falls back to qty when mass not comparable.
 * Manual mode: uses provided cost_share_pct; renormalizes if needed when `normalize` is true.
 * Last line absorbs rounding so the sum is exactly 100.
 */
export function allocateCostShares(
  outputs: readonly ProcessingQtyLine[],
  mode: ProcessingCostAllocMode,
  opts?: { normalizeManual?: boolean },
): number[] {
  const active = outputs.map((line, index) => ({ line, index, qty: Number(line.qty) || 0 })).filter((row) => row.qty > 0);
  const shares = outputs.map(() => 0);
  if (!active.length) return shares;

  if (mode === "manual") {
    const raw = active.map((row) => Math.max(0, Number(row.line.cost_share_pct) || 0));
    const sum = raw.reduce((a, b) => a + b, 0);
    if (sum <= 0) {
      const even = round(100 / active.length, 6);
      active.forEach((row, i) => {
        shares[row.index] = i === active.length - 1 ? round(100 - even * (active.length - 1), 6) : even;
      });
      return shares;
    }
    if (opts?.normalizeManual || Math.abs(sum - 100) > 1e-6) {
      let assigned = 0;
      active.forEach((row, i) => {
        if (i === active.length - 1) {
          shares[row.index] = round(100 - assigned, 6);
        } else {
          const pct = round((raw[i]! / sum) * 100, 6);
          shares[row.index] = pct;
          assigned += pct;
        }
      });
      return shares;
    }
    active.forEach((row, i) => {
      shares[row.index] = round(raw[i]!, 6);
    });
    return shares;
  }

  // mass-based
  const weights = active.map((row) => {
    const kg = qtyAsKg(row.qty, row.line.unit, row.line.mass_kg);
    return kg != null && kg > 0 ? kg : row.qty;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  if (!(total > 0)) {
    const even = round(100 / active.length, 6);
    active.forEach((row, i) => {
      shares[row.index] = i === active.length - 1 ? round(100 - even * (active.length - 1), 6) : even;
    });
    return shares;
  }
  let assigned = 0;
  active.forEach((row, i) => {
    if (i === active.length - 1) {
      shares[row.index] = round(100 - assigned, 6);
    } else {
      const pct = round((weights[i]! / total) * 100, 6);
      shares[row.index] = pct;
      assigned += pct;
    }
  });
  return shares;
}

/** Split total input cost across outputs by share %; last positive line absorbs rounding. */
export function allocateOutputCosts(
  totalCost: number | null,
  costKnown: boolean,
  outputs: readonly { qty: number; cost_share_pct: number }[],
): Array<{ cost_amount: number | null; unit_cost: number | null; cost_known: boolean }> {
  if (!costKnown || totalCost == null || !Number.isFinite(totalCost)) {
    return outputs.map(() => ({ cost_amount: null, unit_cost: null, cost_known: false }));
  }
  const activeIdx = outputs.map((row, index) => ({ row, index })).filter(({ row }) => row.qty > 0 && row.cost_share_pct > 0);
  const result = outputs.map(() => ({ cost_amount: null as number | null, unit_cost: null as number | null, cost_known: true }));
  if (!activeIdx.length) return result;

  let assigned = 0;
  activeIdx.forEach(({ row, index }, i) => {
    const amount =
      i === activeIdx.length - 1 ? round(totalCost - assigned, 4) : round((totalCost * row.cost_share_pct) / 100, 4);
    assigned += i === activeIdx.length - 1 ? 0 : amount;
    result[index] = {
      cost_amount: amount,
      unit_cost: row.qty > 0 ? round(amount / row.qty, 6) : null,
      cost_known: true,
    };
  });
  return result;
}

export function sharesSumOk(shares: readonly number[], tolerance = 0.01): boolean {
  const sum = shares.reduce((a, b) => a + b, 0);
  return Math.abs(sum - 100) <= tolerance;
}
