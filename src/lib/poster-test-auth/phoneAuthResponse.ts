import { NextResponse } from "next/server";
import { serializePosterTestUser } from "@/lib/poster-test-auth/api";
import {
  createPosterTestSessionToken,
  sessionCookieOptions,
} from "@/lib/poster-test-auth/session";
import type { PosterTestUser } from "@/lib/poster-test-auth/types";

export function phoneAuthError(
  status: number,
  error: string,
  message: string,
): NextResponse {
  return NextResponse.json({ success: false, error, message }, { status });
}

export function createPhoneAuthSuccessResponse(user: PosterTestUser): NextResponse {
  const token = createPosterTestSessionToken(user.id);
  if (!token) {
    return phoneAuthError(500, "AUTH_SECRET_MISSING", "POSTER_TEST_AUTH_SECRET не настроен на сервере.");
  }

  const response = NextResponse.json({
    success: true,
    user: serializePosterTestUser(user),
  });
  response.cookies.set(sessionCookieOptions(token));
  return response;
}
