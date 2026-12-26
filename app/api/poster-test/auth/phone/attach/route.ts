import { NextResponse } from "next/server";
import { requirePosterTestUser, serializePosterTestUser } from "@/lib/poster-test-auth/api";
import { phoneAuthError } from "@/lib/poster-test-auth/phoneAuthResponse";
import { attachPhonePinToUser } from "@/lib/poster-test-auth/userService";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await requirePosterTestUser();
  if (auth.errorResponse) return auth.errorResponse;

  let body: { phone?: string; pin?: string };
  try {
    body = (await request.json()) as { phone?: string; pin?: string };
  } catch {
    return phoneAuthError(400, "invalid_json", "Некорректный JSON.");
  }

  const result = await attachPhonePinToUser({
    userId: auth.user.id,
    phone: body.phone ?? "",
    pin: body.pin ?? "",
  });

  if (!result.ok) {
    const status =
      result.code === "invalid_phone" || result.code === "invalid_pin"
        ? 400
        : result.code === "phone_taken" || result.code === "already_has_phone"
          ? 409
          : 500;
    return phoneAuthError(status, result.code, result.message);
  }

  return NextResponse.json({
    success: true,
    user: serializePosterTestUser(result.user),
  });
}
