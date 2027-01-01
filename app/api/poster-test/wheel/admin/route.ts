import { NextResponse } from "next/server";
import { requirePosterTestAdmin } from "@/lib/poster-test-auth/api";
import { normalizeLuckyWheelConfig } from "@/lib/poster-test-auth/luckyWheelConfig";
import {
  loadLuckyWheelAdminDashboard,
  saveLuckyWheelConfig,
  saveLuckyWheelWeek,
} from "@/lib/poster-test-auth/luckyWheelService";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await requirePosterTestAdmin();
  if (auth.errorResponse) return auth.errorResponse;
  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  const dashboard = await loadLuckyWheelAdminDashboard(from, to);
  return NextResponse.json({ success: true, ...dashboard });
}

export async function PUT(request: Request) {
  const auth = await requirePosterTestAdmin();
  if (auth.errorResponse) return auth.errorResponse;
  let body: { config?: unknown; weekStart?: string; cocktailDays?: number[] };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ success: false, message: "Некорректный запрос." }, { status: 400 });
  }

  if (body.config) {
    const ok = await saveLuckyWheelConfig(normalizeLuckyWheelConfig(body.config), auth.user.id);
    if (!ok) return NextResponse.json({ success: false, message: "Не удалось сохранить настройки." }, { status: 500 });
  }
  if (body.weekStart && Array.isArray(body.cocktailDays)) {
    const ok = await saveLuckyWheelWeek(body.weekStart, body.cocktailDays, auth.user.id);
    if (!ok) return NextResponse.json({ success: false, message: "Не удалось сохранить дни коктейля." }, { status: 400 });
  }

  const dashboard = await loadLuckyWheelAdminDashboard("", "");
  return NextResponse.json({ success: true, ...dashboard });
}
