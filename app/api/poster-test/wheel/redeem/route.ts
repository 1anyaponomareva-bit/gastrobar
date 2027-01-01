import { NextResponse } from "next/server";
import { requirePosterTestUser } from "@/lib/poster-test-auth/api";
import { redeemPosterTestWheelBonus } from "@/lib/poster-test-auth/wheelService";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await requirePosterTestUser();
  if (auth.errorResponse) return auth.errorResponse;

  let body: { bonusId?: string };
  try {
    body = (await request.json()) as { bonusId?: string };
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON." }, { status: 400 });
  }

  const bonusId = body.bonusId?.trim() ?? "";
  if (!bonusId) {
    return NextResponse.json({ success: false, message: "bonusId required." }, { status: 400 });
  }

  const result = await redeemPosterTestWheelBonus(auth.user.id, bonusId);
  if (!result.ok) {
    const status = result.code === "not_found" ? 404 : 409;
    return NextResponse.json(
      {
        success: false,
        error: result.code ?? "redeem_failed",
        message: "Не удалось погасить бонус.",
      },
      { status },
    );
  }

  return NextResponse.json({ success: true });
}
