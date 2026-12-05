import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PREP_STOCK_PDF_REPORT_MIN_AGE_MS,
  balancesToPrepStockPdfItems,
  selectPrepStockPdfBaseline,
  type PrepStockPdfReport,
} from "./prepStockPdfReport";

function report(at: string, kitchen = 120): PrepStockPdfReport {
  return {
    at,
    items: { chicken: { kitchen, warehouse: 0 } },
  };
}

test("baseline prefers last report from a previous Vietnam day", () => {
  const now = new Date("2026-12-05T10:00:00+07:00");
  const earlierYesterday = report("2026-12-04T08:00:00+07:00", 100);
  const lastYesterday = report("2026-12-04T18:00:00+07:00", 120);
  const older = report("2026-12-03T12:00:00+07:00", 90);

  const picked = selectPrepStockPdfBaseline(
    [earlierYesterday, lastYesterday, older],
    now,
  );
  assert.equal(picked?.at, lastYesterday.at);
  assert.equal(picked?.items.chicken.kitchen, 120);
});

test("baseline ignores reports from today even when older than 3 hours", () => {
  const now = new Date("2026-12-05T16:00:00+07:00");
  const todayMorning = report("2026-12-05T08:00:00+07:00", 40);
  const yesterday = report("2026-12-04T12:00:00+07:00", 120);

  const picked = selectPrepStockPdfBaseline([todayMorning, yesterday], now);
  assert.equal(picked?.at, yesterday.at);
  assert.equal(picked?.items.chicken.kitchen, 120);
});

test("baseline excludes reports within 3 hours of now", () => {
  const now = new Date("2026-12-05T01:00:00+07:00");
  const withinWindow = report("2026-12-04T23:00:00+07:00", 55);
  const outsideWindow = report("2026-12-04T12:00:00+07:00", 120);
  assert.ok(now.getTime() - Date.parse(withinWindow.at) < PREP_STOCK_PDF_REPORT_MIN_AGE_MS);
  assert.ok(now.getTime() - Date.parse(outsideWindow.at) >= PREP_STOCK_PDF_REPORT_MIN_AGE_MS);

  const picked = selectPrepStockPdfBaseline([withinWindow, outsideWindow], now);
  assert.equal(picked?.at, outsideWindow.at);
  assert.equal(picked?.items.chicken.kitchen, 120);
});

test("baseline is null when only recent or same-day reports exist", () => {
  const now = new Date("2026-12-05T10:00:00+07:00");
  const recent = report("2026-12-05T09:00:00+07:00", 40);
  const todayOlder = report("2026-12-05T02:00:00+07:00", 50);
  assert.equal(selectPrepStockPdfBaseline([recent, todayOlder], now), null);
});

test("balancesToPrepStockPdfItems keeps zeros", () => {
  const items = balancesToPrepStockPdfItems({
    "fish-bites": { kitchen: 0, warehouse: 0 },
    bacon: { kitchen: 12, warehouse: 3 },
  });
  assert.deepEqual(items["fish-bites"], { kitchen: 0, warehouse: 0 });
  assert.deepEqual(items.bacon, { kitchen: 12, warehouse: 3 });
});
