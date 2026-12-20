import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFPage, type PDFFont, rgb } from "pdf-lib";
import type {
  StaffInventoryRow,
  StaffStockRow,
} from "@/components/staff/staffInventoryTypes";
import { getAssetUrl } from "@/lib/appVersion";
import {
  deliverPdfFile,
  type DeliverPdfResult,
} from "@/lib/deliverPdfFile";

import type { StaffInventoryPdfLabels } from "@/lib/staffInventoryI18n";

export type StaffInventoryPdfOptions = {
  venueLabel: string;
  date: string;
  employee: string;
  rows: StaffInventoryRow[];
  stockRows?: StaffStockRow[];
  labels: StaffInventoryPdfLabels;
};

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_LEFT = 40;
const MARGIN_RIGHT = 40;
const MARGIN_TOP = 44;
const MARGIN_BOTTOM = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
const BLOCK_GAP = 10;
const SECTION_GAP = 20;

const COLORS = {
  text: rgb(0.07, 0.07, 0.07),
  muted: rgb(0.42, 0.42, 0.42),
  gold: rgb(0.95, 0.68, 0),
  goldSoft: rgb(1, 0.97, 0.9),
  line: rgb(0.86, 0.86, 0.86),
  section: rgb(0.95, 0.95, 0.95),
  white: rgb(1, 1, 1),
  red: rgb(0.84, 0, 0),
  redSoft: rgb(1, 0.93, 0.93),
  redLine: rgb(0.94, 0.69, 0.69),
};

let fontBytesPromise: Promise<{ regular: ArrayBuffer; bold: ArrayBuffer }> | null =
  null;

async function loadFontBytes(): Promise<{
  regular: ArrayBuffer;
  bold: ArrayBuffer;
}> {
  if (!fontBytesPromise) {
    fontBytesPromise = Promise.all([
      fetch(getAssetUrl("/fonts/NotoSans-Regular.ttf")).then((response) => {
        if (!response.ok) {
          throw new Error("Failed to load NotoSans-Regular.ttf");
        }
        return response.arrayBuffer();
      }),
      fetch(getAssetUrl("/fonts/NotoSans-Bold.ttf")).then((response) => {
        if (!response.ok) {
          throw new Error("Failed to load NotoSans-Bold.ttf");
        }
        return response.arrayBuffer();
      }),
    ]).then(([regular, bold]) => ({ regular, bold }));
  }

  return fontBytesPromise;
}

export function preloadStaffInventoryPdfFonts(): void {
  void loadFontBytes();
}

function money(value: number): string {
  return (Math.round(value * 100) / 100).toString();
}

function groupedRows(rows: StaffInventoryRow[]): Record<string, StaffInventoryRow[]> {
  const groups: Record<string, StaffInventoryRow[]> = {};
  rows.forEach((row) => {
    if (!groups[row.category]) groups[row.category] = [];
    groups[row.category].push(row);
  });
  return groups;
}

function buildPdfFileName(
  venueLabel: string,
  date: string,
  docName = "Inventory",
): string {
  return `${venueLabel.replace(/\s+/g, "")}_${docName}_${date || "checklist"}.pdf`;
}

export function getStaffInventoryPdfFileName(
  venueLabel: string,
  date: string,
  docName?: string,
): string {
  return buildPdfFileName(venueLabel, date, docName);
}

type PdfContext = {
  page: PDFPage;
  y: number;
  font: PDFFont;
  fontBold: PDFFont;
  pdfDoc: PDFDocument;
};

function createPdfContext(
  pdfDoc: PDFDocument,
  font: PDFFont,
  fontBold: PDFFont,
): PdfContext {
  return {
    pdfDoc,
    page: pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]),
    y: PAGE_HEIGHT - MARGIN_TOP,
    font,
    fontBold,
  };
}

function ensureSpace(ctx: PdfContext, needed: number) {
  if (ctx.y - needed >= MARGIN_BOTTOM) return;
  ctx.page = ctx.pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  ctx.y = PAGE_HEIGHT - MARGIN_TOP;
}

function drawFilledBox(
  ctx: PdfContext,
  x: number,
  topY: number,
  width: number,
  height: number,
  fill: ReturnType<typeof rgb>,
  border = COLORS.line,
) {
  ctx.page.drawRectangle({
    x,
    y: topY - height,
    width,
    height,
    color: fill,
    borderColor: border,
    borderWidth: 0.6,
  });
}

function drawTextLine(
  ctx: PdfContext,
  text: string,
  x: number,
  baselineY: number,
  size: number,
  activeFont: PDFFont,
  color = COLORS.text,
) {
  ctx.page.drawText(text, {
    x,
    y: baselineY,
    size,
    font: activeFont,
    color,
  });
}

function wrapText(
  text: string,
  activeFont: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (!normalized) return [""];

  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";

  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;
    if (activeFont.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
      return;
    }

    if (current) lines.push(current);
    current = word;
  });

  if (current) lines.push(current);
  return lines.length ? lines : [normalized];
}

function measureWrappedText(
  text: string,
  activeFont: PDFFont,
  fontSize: number,
  maxWidth: number,
  lineGap = 4,
): { lines: string[]; height: number } {
  const lines = wrapText(text, activeFont, fontSize, maxWidth);
  const height = lines.length * fontSize + Math.max(0, lines.length - 1) * lineGap;
  return { lines, height };
}

function drawWrappedLines(
  ctx: PdfContext,
  lines: string[],
  topY: number,
  options: {
    x?: number;
    size: number;
    bold?: boolean;
    color?: ReturnType<typeof rgb>;
    lineGap?: number;
  },
): number {
  const x = options.x ?? MARGIN_LEFT;
  const activeFont = options.bold ? ctx.fontBold : ctx.font;
  const color = options.color ?? COLORS.text;
  const lineGap = options.lineGap ?? 4;
  const lineStep = options.size + lineGap;
  let baselineY = topY - options.size;

  lines.forEach((line) => {
    drawTextLine(ctx, line, x, baselineY, options.size, activeFont, color);
    baselineY -= lineStep;
  });

  return lines.length * lineStep - lineGap;
}

function drawWrappedBlock(
  ctx: PdfContext,
  text: string,
  size: number,
  options: {
    x?: number;
    maxWidth?: number;
    bold?: boolean;
    color?: ReturnType<typeof rgb>;
    lineGap?: number;
    gapAfter?: number;
  } = {},
): number {
  const maxWidth = options.maxWidth ?? CONTENT_WIDTH;
  const activeFont = options.bold ? ctx.fontBold : ctx.font;
  const { lines, height } = measureWrappedText(
    text,
    activeFont,
    size,
    maxWidth,
    options.lineGap,
  );
  const gapAfter = options.gapAfter ?? BLOCK_GAP;

  ensureSpace(ctx, height + gapAfter);
  const topY = ctx.y;
  drawWrappedLines(ctx, lines, topY, { ...options, size });
  ctx.y = topY - height - gapAfter;
  return height + gapAfter;
}

function drawHeader(ctx: PdfContext, options: StaffInventoryPdfOptions, rows: StaffInventoryRow[]) {
  const { labels } = options;
  const title = labels.title;
  const titleBlock = measureWrappedText(title, ctx.fontBold, 20, CONTENT_WIDTH);
  const meta = [labels.dateLine, labels.employeeLine];
  const metaLineHeight = 14;
  const metaHeight = meta.length * metaLineHeight + 16;
  const headerHeight =
    8 +
    titleBlock.height +
    10 +
    metaHeight +
    SECTION_GAP;

  ensureSpace(ctx, headerHeight);
  const headerTop = ctx.y;

  drawFilledBox(ctx, MARGIN_LEFT, headerTop, CONTENT_WIDTH, 4, COLORS.gold, COLORS.gold);

  let topY = headerTop - 12;
  drawWrappedLines(ctx, titleBlock.lines, topY, { size: 20, bold: true });
  topY -= titleBlock.height + 10;

  const metaTop = topY;
  drawFilledBox(ctx, MARGIN_LEFT, metaTop, CONTENT_WIDTH, metaHeight, COLORS.goldSoft);

  let metaBaseline = metaTop - 14;
  meta.forEach((line) => {
    drawTextLine(ctx, line, MARGIN_LEFT + 12, metaBaseline, 10, ctx.font, COLORS.text);
    metaBaseline -= metaLineHeight;
  });

  topY = metaTop - metaHeight - 8;
  ctx.y = headerTop - headerHeight;
}

function drawSectionTitle(ctx: PdfContext, title: string) {
  const size = 11;
  const height = 24;
  const total = height + BLOCK_GAP;

  ensureSpace(ctx, total);
  const topY = ctx.y;
  drawFilledBox(ctx, MARGIN_LEFT, topY, CONTENT_WIDTH, height, COLORS.section);
  drawTextLine(
    ctx,
    title.toUpperCase(),
    MARGIN_LEFT + 10,
    topY - 16,
    size,
    ctx.fontBold,
    COLORS.text,
  );
  ctx.y = topY - total;
}

function drawTableHeader(ctx: PdfContext, labels: StaffInventoryPdfLabels) {
  const height = 20;
  const total = height + 6;

  ensureSpace(ctx, total);
  const topY = ctx.y;
  drawFilledBox(ctx, MARGIN_LEFT, topY, CONTENT_WIDTH, height, COLORS.section);

  const baseline = topY - 14;
  drawTextLine(ctx, "#", MARGIN_LEFT + 8, baseline, 8, ctx.fontBold);
  drawTextLine(ctx, labels.colItem, MARGIN_LEFT + 28, baseline, 8, ctx.fontBold);
  drawTextLine(ctx, labels.colLeft, 350, baseline, 8, ctx.fontBold);
  drawTextLine(ctx, labels.colNeeded, 460, baseline, 8, ctx.fontBold);

  ctx.y = topY - total;
}

function formatStockValue(value: number, unit: string, isFilled: boolean): string {
  if (!isFilled) return "";
  return `${money(value)} ${unit}`;
}

function drawTableRow(
  ctx: PdfContext,
  row: StaffInventoryRow,
  index: number,
) {
  const labelSize = 9;
  const labelWidth = 250;
  const lines = wrapText(row.name, ctx.fontBold, labelSize, labelWidth);
  const lineGap = 3;
  const textHeight = lines.length * labelSize + Math.max(0, lines.length - 1) * lineGap;
  const rowHeight = Math.max(textHeight + 12, 22);
  const total = rowHeight + 6;

  ensureSpace(ctx, total);
  const rowTop = ctx.y;
  drawFilledBox(ctx, MARGIN_LEFT, rowTop, CONTENT_WIDTH, rowHeight, COLORS.white);

  const baseline = rowTop - 14;
  drawTextLine(ctx, String(index + 1), MARGIN_LEFT + 8, baseline, 9, ctx.font);
  drawTextLine(
    ctx,
    formatStockValue(row.current, row.leftUnit, row.hasCurrent),
    350,
    baseline,
    9,
    ctx.font,
  );
  drawTextLine(
    ctx,
    formatStockValue(row.needed, row.neededUnit, row.hasNeeded),
    460,
    baseline,
    9,
    ctx.font,
  );

  let labelBaseline = rowTop - 12;
  lines.forEach((line) => {
    drawTextLine(ctx, line, MARGIN_LEFT + 28, labelBaseline, labelSize, ctx.fontBold);
    labelBaseline -= labelSize + lineGap;
  });

  ctx.y = rowTop - total;
}

function drawStockTableHeader(ctx: PdfContext, labels: StaffInventoryPdfLabels, showWarehouse: boolean) {
  const height = 20;
  const total = height + 6;

  ensureSpace(ctx, total);
  const topY = ctx.y;
  drawFilledBox(ctx, MARGIN_LEFT, topY, CONTENT_WIDTH, height, COLORS.section);

  const baseline = topY - 14;
  drawTextLine(ctx, "#", MARGIN_LEFT + 8, baseline, 8, ctx.fontBold);
  drawTextLine(ctx, labels.colItem, MARGIN_LEFT + 28, baseline, 8, ctx.fontBold);
  drawTextLine(ctx, labels.colRestaurant, STOCK_COL_IN_HOUSE, baseline, 8, ctx.fontBold);
  if (showWarehouse) {
    drawTextLine(ctx, labels.colWarehouse, STOCK_COL_WAREHOUSE, baseline, 8, ctx.fontBold);
  }
  drawTextLine(ctx, labels.colChangeDate, STOCK_COL_CHANGE_DATE, baseline, 8, ctx.fontBold);
  drawTextLine(ctx, labels.colTask, STOCK_COL_TASK, baseline, 8, ctx.fontBold);

  ctx.y = topY - total;
}

const STOCK_COL_IN_HOUSE = 220;
const STOCK_COL_WAREHOUSE = 295;
const STOCK_COL_CHANGE_DATE = 370;
const STOCK_COL_TASK = 480;
const STOCK_QTY_WIDTH = 72;
const STOCK_YDAY_WIDTH = 105;
const STOCK_NAME_WIDTH = 175;

/** "48 pcs · 2 bag + 8 pcs" → ["48 pcs", "2 bag + 8 pcs"] so base unit stays primary. */
function stockQtyLines(label: string | undefined, value: number, unit: string): string[] {
  const raw = String(label ?? "").trim();
  if (raw) {
    return raw
      .split("·")
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [`${money(value)} ${unit}`];
}

function drawStockQtyBlock(
  ctx: PdfContext,
  lines: string[],
  x: number,
  topBaseline: number,
  size: number,
  activeFont: PDFFont,
  color: ReturnType<typeof rgb>,
  maxWidth = STOCK_QTY_WIDTH,
) {
  let y = topBaseline;
  lines.forEach((line) => {
    const clipped =
      activeFont.widthOfTextAtSize(line, size) <= maxWidth
        ? line
        : wrapText(line, activeFont, size, maxWidth)[0] || line;
    drawTextLine(ctx, clipped, x, y, size, activeFont, color);
    y -= size + 2;
  });
}

function previousStockLines(row: StaffStockRow): string[] {
  const qty = String(row.previousLabel || "").trim();
  const date = String(row.previousDate || "").trim();
  if (!qty && !date) return ["—"];
  // Change-date column: marked date first, then remembered qty.
  return [...(date ? [date] : []), qty || "—"];
}

function drawStockRow(ctx: PdfContext, row: StaffStockRow, index: number, showWarehouse: boolean) {
  const flagged = row.task !== null;
  const inHouseLines = row.hasRestaurant
    ? stockQtyLines(row.restaurantLabel, row.restaurant, row.unit)
    : [];
  const warehouseLines = row.noWarehouse
    ? [row.warehouseLabel || "—"]
    : stockQtyLines(
        row.warehouseLabel,
        row.hasWarehouse ? row.warehouse : 0,
        row.unit,
      );
  const previousLines = previousStockLines(row);
  const nameLines = wrapText(row.name, ctx.fontBold, 9, STOCK_NAME_WIDTH);
  const qtyLines = Math.max(
    inHouseLines.length,
    warehouseLines.length,
    previousLines.length,
    1,
  );
  const nameBlock = nameLines.length * 9 + Math.max(0, nameLines.length - 1) * 2;
  const qtyBlock = qtyLines * 8 + Math.max(0, qtyLines - 1) * 2;
  const rowHeight = Math.max(22, Math.max(nameBlock, qtyBlock) + 12);
  const total = rowHeight + 6;

  ensureSpace(ctx, total);
  const rowTop = ctx.y;
  drawFilledBox(
    ctx,
    MARGIN_LEFT,
    rowTop,
    CONTENT_WIDTH,
    rowHeight,
    flagged ? COLORS.redSoft : COLORS.white,
    flagged ? COLORS.redLine : COLORS.line,
  );

  const baseline = rowTop - 12;
  drawTextLine(ctx, String(index + 1), MARGIN_LEFT + 8, baseline, 9, ctx.font);
  let nameY = baseline;
  nameLines.forEach((line) => {
    drawTextLine(ctx, line, MARGIN_LEFT + 28, nameY, 9, ctx.fontBold);
    nameY -= 11;
  });
  if (row.task) {
    drawTextLine(ctx, row.task, STOCK_COL_TASK, baseline, 8, ctx.fontBold, COLORS.red);
  }
  drawStockQtyBlock(
    ctx,
    inHouseLines,
    STOCK_COL_IN_HOUSE,
    baseline,
    8,
    row.lowInHouse ? ctx.fontBold : ctx.font,
    row.lowInHouse ? COLORS.red : COLORS.text,
  );
  if (showWarehouse) {
    drawStockQtyBlock(
      ctx,
      warehouseLines,
      STOCK_COL_WAREHOUSE,
      baseline,
      8,
      row.lowWarehouse ? ctx.fontBold : ctx.font,
      row.lowWarehouse ? COLORS.red : COLORS.text,
    );
  }
  drawStockQtyBlock(
    ctx,
    previousLines,
    STOCK_COL_CHANGE_DATE,
    baseline,
    7,
    ctx.font,
    COLORS.muted,
    STOCK_YDAY_WIDTH,
  );

  ctx.y = rowTop - total;
}

export async function makeStaffInventoryPdfBlob(
  options: StaffInventoryPdfOptions,
): Promise<Blob> {
  const rows = options.rows.filter((row) => row.hasCurrent || row.hasNeeded);
  // Prep Stock marks every catalog row filled (including qty 0). Staff purchase PDF still omits blanks.
  const stockRows = (options.stockRows ?? []).filter((row) => row.filled);
  const { regular, bold } = await loadFontBytes();
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const font = await pdfDoc.embedFont(regular);
  const fontBold = await pdfDoc.embedFont(bold);
  const ctx = createPdfContext(pdfDoc, font, fontBold);

  drawHeader(ctx, options, rows);

  if (!rows.length && !stockRows.length) {
    drawWrappedBlock(ctx, options.labels.emptyMessage, 14, { bold: true });
  } else {
    const groups = groupedRows(rows);
    Object.keys(groups).forEach((category) => {
      drawSectionTitle(ctx, options.labels.categoryLabel(category));
      drawTableHeader(ctx, options.labels);
      groups[category].forEach((row, index) => drawTableRow(ctx, row, index));
      ctx.y -= 4;
    });

    if (stockRows.length) {
      const showWarehouse = stockRows.some((row) => !row.noWarehouse);
      drawStockTableHeader(ctx, options.labels, showWarehouse);
      stockRows.forEach((row, index) => drawStockRow(ctx, row, index, showWarehouse));
      ctx.y -= 4;
    }
  }

  const bytes = await pdfDoc.save();
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}

export type SupplierOrderPdfRow = {
  name: string;
  details: string;
  quantity: number;
  unit: string;
  packInfo?: string;
  itemNo?: string;
};

export type SupplierOrderPdfOptions = {
  title: string;
  dateLine: string;
  employeeLine: string;
  rows: SupplierOrderPdfRow[];
  emptyMessage: string;
  footerLines?: string[];
};

const ORDER_COL_QTY = 320;
const ORDER_COL_ITEM_NO = 460;
const ORDER_QTY_WIDTH = ORDER_COL_ITEM_NO - ORDER_COL_QTY - 8;
const ORDER_ITEM_WIDTH = ORDER_COL_QTY - (MARGIN_LEFT + 28) - 10;
const ORDER_ITEM_NO_WIDTH = MARGIN_LEFT + CONTENT_WIDTH - ORDER_COL_ITEM_NO - 8;

function drawOrderTableHeader(ctx: PdfContext) {
  const height = 20;
  ensureSpace(ctx, height + 6);
  const topY = ctx.y;
  drawFilledBox(ctx, MARGIN_LEFT, topY, CONTENT_WIDTH, height, COLORS.section);
  const baseline = topY - 14;
  drawTextLine(ctx, "#", MARGIN_LEFT + 8, baseline, 8, ctx.fontBold);
  drawTextLine(ctx, "ITEM / MẶT HÀNG", MARGIN_LEFT + 28, baseline, 8, ctx.fontBold);
  drawTextLine(ctx, "QTY / SỐ LƯỢNG", ORDER_COL_QTY, baseline, 8, ctx.fontBold);
  drawTextLine(ctx, "ITEM # / MÃ HÀNG", ORDER_COL_ITEM_NO, baseline, 8, ctx.fontBold);
  ctx.y = topY - height - 6;
}

function drawOrderRow(ctx: PdfContext, row: SupplierOrderPdfRow, index: number) {
  const nameLines = wrapText(row.name, ctx.fontBold, 9, ORDER_ITEM_WIDTH);
  const detailLines = row.details
    ? wrapText(row.details, ctx.font, 8, ORDER_ITEM_WIDTH)
    : [];
  const itemNoLines = row.itemNo
    ? wrapText(row.itemNo, ctx.font, 8, ORDER_ITEM_NO_WIDTH)
    : [];
  const packLines = row.packInfo
    ? wrapText(row.packInfo, ctx.font, 8, ORDER_QTY_WIDTH)
    : [];
  const leftHeight = nameLines.length * 12 + detailLines.length * 11;
  const qtyHeight = 14 + packLines.length * 11;
  const rowHeight = Math.max(
    22,
    leftHeight + 10,
    itemNoLines.length * 11 + 10,
    qtyHeight + 10,
  );

  ensureSpace(ctx, rowHeight + 6);
  const rowTop = ctx.y;
  drawFilledBox(ctx, MARGIN_LEFT, rowTop, CONTENT_WIDTH, rowHeight, COLORS.white);

  const baseline = rowTop - 14;
  drawTextLine(ctx, String(index + 1), MARGIN_LEFT + 8, baseline, 9, ctx.font);
  drawTextLine(
    ctx,
    `${money(row.quantity)} ${row.unit}`,
    ORDER_COL_QTY,
    baseline,
    10,
    ctx.fontBold,
  );
  packLines.forEach((line, lineIndex) => {
    drawTextLine(ctx, line, ORDER_COL_QTY, baseline - 12 - lineIndex * 11, 8, ctx.font, COLORS.muted);
  });

  let y = baseline;
  nameLines.forEach((line) => {
    drawTextLine(ctx, line, MARGIN_LEFT + 28, y, 9, ctx.fontBold);
    y -= 12;
  });
  detailLines.forEach((line) => {
    drawTextLine(ctx, line, MARGIN_LEFT + 28, y + 1, 8, ctx.font, COLORS.muted);
    y -= 11;
  });

  let noY = baseline;
  itemNoLines.forEach((line) => {
    drawTextLine(ctx, line, ORDER_COL_ITEM_NO, noY, 8, ctx.font);
    noY -= 11;
  });

  ctx.y = rowTop - rowHeight - 6;
}

function drawOrderFooter(ctx: PdfContext, lines: string[]) {
  const blocks = lines.map((line, index) =>
    measureWrappedText(line, index === 0 ? ctx.fontBold : ctx.font, 10, CONTENT_WIDTH - 24, 3),
  );
  const height = blocks.reduce((sum, block) => sum + block.height, 0) + (lines.length - 1) * 5 + 22;
  ensureSpace(ctx, height + SECTION_GAP);
  const topY = ctx.y - SECTION_GAP;
  drawFilledBox(ctx, MARGIN_LEFT, topY, CONTENT_WIDTH, height, COLORS.goldSoft);
  let y = topY - 11;
  blocks.forEach((block, index) => {
    y -= drawWrappedLines(ctx, block.lines, y, {
      x: MARGIN_LEFT + 12,
      size: 10,
      bold: index === 0,
      lineGap: 3,
    }) + 5;
  });
  ctx.y = topY - height;
}

export async function makeSupplierOrderPdfBlob(
  options: SupplierOrderPdfOptions,
): Promise<Blob> {
  const { regular, bold } = await loadFontBytes();
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const ctx = createPdfContext(
    pdfDoc,
    await pdfDoc.embedFont(regular),
    await pdfDoc.embedFont(bold),
  );

  drawHeader(
    ctx,
    {
      labels: {
        title: options.title,
        dateLine: options.dateLine,
        employeeLine: options.employeeLine,
      },
    } as StaffInventoryPdfOptions,
    [],
  );

  if (!options.rows.length) {
    drawWrappedBlock(ctx, options.emptyMessage, 14, { bold: true });
  } else {
    drawOrderTableHeader(ctx);
    options.rows.forEach((row, index) => drawOrderRow(ctx, row, index));
  }

  if (options.footerLines?.length) drawOrderFooter(ctx, options.footerLines);

  const bytes = await pdfDoc.save();
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}

export async function exportStaffInventoryPdf(
  options: StaffInventoryPdfOptions,
): Promise<DeliverPdfResult> {
  const blob = await makeStaffInventoryPdfBlob(options);
  const fileName = buildPdfFileName(options.venueLabel, options.date);
  return deliverPdfFile(blob, fileName);
}
