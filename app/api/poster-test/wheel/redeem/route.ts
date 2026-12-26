import { NextResponse } from "next/server";
import { requirePosterTestUser } from "@/lib/poster-test-auth/api";

export const runtime = "nodejs";

export async function POST() {
  const auth = await requirePosterTestUser();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json(
    {
      success: false,
      error: "STAFF_ONLY",
      message: "Only staff can confirm prize redemption.",
    },
    { status: 403 },
  );
}
