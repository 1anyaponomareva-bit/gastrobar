import { vietnamIsoDate, vietnamTodayIso } from "@/lib/orders/datetime";

/** Accidental near-term PDFs must not become the day-earlier baseline. */
export const PREP_STOCK_PDF_REPORT_MIN_AGE_MS = 3 * 60 * 60 * 1000;

const STORAGE_KEY = "gf_gastrofood_prep_stock_pdf_reports";
const MAX_REPORTS = 40;

export type PrepStockPdfReportItem = {
  kitchen: number;
  warehouse: number;
};

export type PrepStockPdfReport = {
  /** ISO timestamptz when this report was remembered. */
  at: string;
  items: Record<string, PrepStockPdfReportItem>;
};

export type PrepStockPdfBalanceLike = {
  kitchen?: number | null;
  warehouse?: number | null;
};

function normalizeItem(raw: unknown): PrepStockPdfReportItem | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const kitchen = Number(row.kitchen);
  const warehouse = Number(row.warehouse);
  return {
    kitchen: Number.isFinite(kitchen) ? kitchen : 0,
    warehouse: Number.isFinite(warehouse) ? warehouse : 0,
  };
}

function normalizeReport(raw: unknown): PrepStockPdfReport | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const at = String(row.at || "").trim();
  if (!at || !Number.isFinite(Date.parse(at))) return null;
  const itemsRaw =
    row.items && typeof row.items === "object"
      ? (row.items as Record<string, unknown>)
      : {};
  const items: Record<string, PrepStockPdfReportItem> = {};
  for (const [id, value] of Object.entries(itemsRaw)) {
    const item = normalizeItem(value);
    if (item) items[id] = item;
  }
  return { at, items };
}

/** Pure selection: last valid report from a previous Vietnam calendar day, outside the 3h window. */
export function selectPrepStockPdfBaseline(
  reports: PrepStockPdfReport[],
  now: Date = new Date(),
): PrepStockPdfReport | null {
  const nowMs = now.getTime();
  const today = vietnamTodayIso(now);
  if (!today) return null;

  const eligible = reports
    .map(normalizeReport)
    .filter((report): report is PrepStockPdfReport => {
      if (!report) return false;
      const atMs = Date.parse(report.at);
      if (!Number.isFinite(atMs)) return false;
      if (nowMs - atMs < PREP_STOCK_PDF_REPORT_MIN_AGE_MS) return false;
      const day = vietnamIsoDate(report.at);
      // Comparison day must be yesterday (or earlier), never today.
      return Boolean(day) && day < today;
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return eligible[0] ?? null;
}

export function balancesToPrepStockPdfItems(
  balances: Record<string, PrepStockPdfBalanceLike>,
): Record<string, PrepStockPdfReportItem> {
  const items: Record<string, PrepStockPdfReportItem> = {};
  for (const [id, bal] of Object.entries(balances)) {
    const kitchen = Number(bal?.kitchen);
    const warehouse = Number(bal?.warehouse);
    items[id] = {
      kitchen: Number.isFinite(kitchen) ? kitchen : 0,
      warehouse: Number.isFinite(warehouse) ? warehouse : 0,
    };
  }
  return items;
}

export function readPrepStockPdfReports(): PrepStockPdfReport[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeReport)
      .filter((report): report is PrepStockPdfReport => Boolean(report));
  } catch {
    return [];
  }
}

export function rememberPrepStockPdfReport(
  balances: Record<string, PrepStockPdfBalanceLike>,
  at: Date = new Date(),
): PrepStockPdfReport {
  const report: PrepStockPdfReport = {
    at: at.toISOString(),
    items: balancesToPrepStockPdfItems(balances),
  };
  if (typeof window === "undefined") return report;

  const next = [report, ...readPrepStockPdfReports()]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, MAX_REPORTS);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota / private-mode failures; PDF still works without memory.
  }
  return report;
}

export function getPrepStockPdfBaseline(
  now: Date = new Date(),
): PrepStockPdfReport | null {
  return selectPrepStockPdfBaseline(readPrepStockPdfReports(), now);
}
