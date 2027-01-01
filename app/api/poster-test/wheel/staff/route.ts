import { NextResponse } from "next/server";
import { requirePosterTestStaff } from "@/lib/poster-test-auth/api";
import {
  lookupLuckyWheelWin,
  redeemLuckyWheelWin,
  suggestLuckyWheelRedemption,
} from "@/lib/poster-test-auth/luckyWheelService";
import type { LuckyWheelVisitKind, LuckyWheelVisitReason } from "@/lib/poster-test-auth/luckyWheelConfig";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await requirePosterTestStaff();
  if (auth.errorResponse) return auth.errorResponse;

  const url = new URL(request.url);
  const publicId = url.searchParams.get("id")?.trim() ?? "";
  const token = url.searchParams.get("token")?.trim() ?? "";
  if (!publicId) {
    return NextResponse.json({ success: false, message: "Нужен номер выигрыша." }, { status: 400 });
  }

  const win = await lookupLuckyWheelWin(publicId, token || null);
  if (!win) {
    return NextResponse.json({ success: false, message: "Выигрыш не найден." }, { status: 404 });
  }

  const suggestion = await suggestLuckyWheelRedemption(String(win.user_id));
  return NextResponse.json({
    success: true,
    win: {
      publicId: win.public_id,
      prizeKind: win.prize_kind,
      status: win.status,
      wonAt: win.won_at,
      expiresAt: win.expires_at,
      costVnd: win.cost_vnd,
      visitAt: win.visit_at,
      paidOrderVnd: win.paid_order_vnd,
      orderNumber: win.order_number,
      visitKind: win.visit_kind,
      visitReason: win.visit_reason,
    },
    suggestion,
  });
}

export async function POST(request: Request) {
  const auth = await requirePosterTestStaff();
  if (auth.errorResponse) return auth.errorResponse;

  let body: {
    publicId?: string;
    token?: string;
    paidOrderVnd?: number;
    orderId?: string | null;
    orderNumber?: string | null;
    visitKind?: LuckyWheelVisitKind;
    visitReason?: LuckyWheelVisitReason;
    visitAt?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ success: false, message: "Некорректный запрос." }, { status: 400 });
  }

  if (!body.publicId || !body.token) {
    return NextResponse.json({ success: false, message: "Нужны номер выигрыша и защитный код." }, { status: 400 });
  }

  const result = await redeemLuckyWheelWin({
    publicId: body.publicId,
    token: body.token,
    staffId: auth.user.id,
    paidOrderVnd: body.paidOrderVnd ?? 0,
    orderId: body.orderId,
    orderNumber: body.orderNumber,
    visitKind: body.visitKind,
    visitReason: body.visitReason ?? "unspecified",
    visitAt: body.visitAt,
  });

  if (!result.ok) {
    return NextResponse.json({ success: false, error: result.code ?? "redeem_failed" }, { status: 409 });
  }
  return NextResponse.json({ success: true, win: result.win });
}
