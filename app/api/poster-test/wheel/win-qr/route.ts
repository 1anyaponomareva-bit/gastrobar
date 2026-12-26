import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { requirePosterTestUser } from "@/lib/poster-test-auth/api";
import { lookupLuckyWheelWin } from "@/lib/poster-test-auth/luckyWheelService";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await requirePosterTestUser();
  if (auth.errorResponse) return auth.errorResponse;

  const url = new URL(request.url);
  const publicId = url.searchParams.get("id")?.trim() ?? "";
  const token = url.searchParams.get("token")?.trim() ?? "";
  if (!publicId || !token) {
    return NextResponse.json({ success: false, message: "id and token required" }, { status: 400 });
  }

  const win = await lookupLuckyWheelWin(publicId, token);
  if (!win || String(win.user_id) !== auth.user.id) {
    return NextResponse.json({ success: false, message: "Win not found" }, { status: 404 });
  }

  const target = `${url.origin}/poster-test/merchant?win=${encodeURIComponent(publicId)}&token=${encodeURIComponent(token)}`;
  const svg = await QRCode.toString(target, {
    type: "svg",
    margin: 1,
    color: { dark: "#000000", light: "#FFFFFFFF" },
  });

  return new NextResponse(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" },
  });
}
