/** Vietnam wall clock (no DST). Postgres timestamptz arrives as UTC ISO. */
export const VIETNAM_TZ = "Asia/Ho_Chi_Minh";

/** Fixed offset — Android WebViews sometimes lack ICU zone data for Asia/Ho_Chi_Minh. */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

type YmdHm = { year: string; month: string; day: string; hour: string; minute: string };

/** Calendar + clock in Nha Trang via UTC+7 arithmetic (no Intl timezone dependency). */
function vietnamYmdHm(date: Date): YmdHm {
  const shifted = new Date(date.getTime() + VN_OFFSET_MS);
  return {
    year: String(shifted.getUTCFullYear()),
    month: String(shifted.getUTCMonth() + 1).padStart(2, "0"),
    day: String(shifted.getUTCDate()).padStart(2, "0"),
    hour: String(shifted.getUTCHours()).padStart(2, "0"),
    minute: String(shifted.getUTCMinutes()).padStart(2, "0"),
  };
}

/** Calendar date `YYYY-MM-DD` in Asia/Ho_Chi_Minh. Independent of the device timezone. */
export function vietnamTodayIso(now: Date = new Date()): string {
  const { year, month, day } = vietnamYmdHm(now);
  return year && month && day ? `${year}-${month}-${day}` : "";
}

/** Clock `HH:mm` in Asia/Ho_Chi_Minh. */
export function vietnamNowTime(now: Date = new Date()): string {
  const { hour, minute } = vietnamYmdHm(now);
  return hour && minute ? `${hour}:${minute}` : "";
}

/** `YYYY-MM-DDTHH:mm` wall time in Asia/Ho_Chi_Minh (datetime-local inputs). */
export function vietnamDateTimeLocal(now: Date = new Date()): string {
  const { year, month, day, hour, minute } = vietnamYmdHm(now);
  if (!year || !month || !day || !hour || !minute) return "";
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

/** Calendar `YYYY-MM-DD`: date-only strings stay put; instants convert in Vietnam. */
export function vietnamIsoDate(value: string | Date): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (DATE_ONLY.test(trimmed)) return trimmed;
    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? "" : vietnamTodayIso(date);
  }
  return Number.isNaN(value.getTime()) ? "" : vietnamTodayIso(value);
}

function joinDate(parts: YmdHm): string {
  if (!parts.day || !parts.month || !parts.year) return "";
  return `${parts.day}.${parts.month}.${parts.year}`;
}

function joinDateTime(parts: YmdHm): string {
  const date = joinDate(parts);
  if (!date) return "";
  if (!parts.hour || !parts.minute) return date;
  return `${date} ${parts.hour}:${parts.minute}`;
}

function parseInstant(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Calendar date `dd.mm.yyyy`. Date-only strings stay on that calendar day. */
export function formatVietnamDate(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (DATE_ONLY.test(trimmed)) {
    const [year, month, day] = trimmed.split("-");
    return `${day}.${month}.${year}`;
  }
  const date = parseInstant(trimmed);
  return date ? joinDate(vietnamYmdHm(date)) : "";
}

/** `dd.mm.yyyy HH:mm` in Asia/Ho_Chi_Minh. Date-only values omit the time. */
export function formatVietnamDateTime(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (DATE_ONLY.test(trimmed)) return formatVietnamDate(trimmed);
  const date = parseInstant(trimmed);
  return date ? joinDateTime(vietnamYmdHm(date)) : "";
}

/** Date that belongs next to the status chip: received → when received, otherwise when ordered. */
export function orderStatusInstant(order: {
  status: string;
  receivedAt?: string | null;
  placedAt?: string | null;
  createdAt?: string | null;
}): string | null {
  if (order.status === "received" || order.status === "partial") {
    return order.receivedAt || order.placedAt || order.createdAt || null;
  }
  return order.placedAt || order.createdAt || null;
}
