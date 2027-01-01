import { NextResponse } from "next/server";
import { requirePosterTestUser } from "@/lib/poster-test-auth/api";
import {
  executePosterTestWheelSpin,
  getPosterTestWheelStatus,
  resetPosterTestWheel,
} from "@/lib/poster-test-auth/wheelService";
import { isPosterTestWheelTestMode } from "@/lib/poster-test-auth/wheelTestMode";

export const runtime = "nodejs";

function serializeWin(win: {
  id: string;
  publicId: string;
  confirmToken: string;
  type: string;
  prizeKind: string;
  createdAt: number;
  expiresAt: number;
  redeemed: boolean;
  status: string;
  navBarCategory: string | null;
} | null) {
  if (!win) return null;
  return {
    id: win.publicId,
    publicId: win.publicId,
    confirmToken: win.confirmToken,
    type: win.type,
    prizeKind: win.prizeKind,
    productId: null,
    navBarCategory: win.navBarCategory,
    createdAt: win.createdAt,
    expiresAt: win.expiresAt,
    redeemed: win.redeemed,
    status: win.status,
  };
}

export async function GET() {
  const auth = await requirePosterTestUser();
  if (auth.errorResponse) return auth.errorResponse;

  const testMode = isPosterTestWheelTestMode(auth.user);
  const status = await getPosterTestWheelStatus(auth.user.id, { testMode });
  if (!status) {
    return NextResponse.json({ success: false, message: "Could not load wheel status." }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    canSpin: status.canSpin,
    msUntilNextSpin: status.msUntilNextSpin,
    promotionOpen: status.promotionOpen,
    bonusHoursOpen: status.bonusHoursOpen,
    lastResult: status.lastResult
      ? {
          ...status.lastResult,
          win: serializeWin(status.lastResult.win),
        }
      : null,
    activeBonus: serializeWin(status.activeWin),
    latestWinStatus: status.latestWinStatus,
    testMode,
  });
}

export async function POST(request: Request) {
  const auth = await requirePosterTestUser();
  if (auth.errorResponse) return auth.errorResponse;
  const testMode = isPosterTestWheelTestMode(auth.user);

  let requestId: string | null = null;
  try {
    const body = (await request.json()) as { requestId?: string };
    requestId = body.requestId?.trim() || null;
  } catch {
    requestId = null;
  }

  const result = await executePosterTestWheelSpin(auth.user.id, requestId, { testMode });

  if (!result.ok) {
    if (result.code === "cooldown") {
      return NextResponse.json(
        {
          success: false,
          error: "COOLDOWN",
          msUntilNextSpin: result.msUntilNextSpin,
          lastResult: result.lastResult ?? null,
          message: "Wheel spin is on cooldown.",
          testMode,
        },
        { status: 429 },
      );
    }
    if (result.code === "inactive") {
      return NextResponse.json(
        { success: false, error: "INACTIVE", message: "Lucky Wheel promotion is not active." },
        { status: 403 },
      );
    }
    return NextResponse.json({ success: false, message: "Could not execute wheel spin." }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    outcome: {
      ...result.outcome,
      win: serializeWin(result.outcome.win),
    },
    bonus: serializeWin(result.outcome.win),
    msUntilNextSpin: result.msUntilNextSpin,
    canSpin: testMode,
    testMode,
  });
}

export async function DELETE() {
  const auth = await requirePosterTestUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isPosterTestWheelTestMode(auth.user)) {
    return NextResponse.json({ success: false, message: "Wheel test mode is disabled." }, { status: 403 });
  }

  const ok = await resetPosterTestWheel(auth.user.id);
  if (!ok) {
    return NextResponse.json({ success: false, message: "Could not reset wheel state." }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    canSpin: true,
    msUntilNextSpin: 0,
    activeBonus: null,
    testMode: true,
  });
}
