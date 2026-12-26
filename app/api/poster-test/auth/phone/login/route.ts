import { isPosterTestDbConfigured } from "@/lib/poster-test-auth/db";
import {
  createPhoneAuthSuccessResponse,
  phoneAuthError,
} from "@/lib/poster-test-auth/phoneAuthResponse";
import { loginPhoneUser } from "@/lib/poster-test-auth/userService";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isPosterTestDbConfigured()) {
    return phoneAuthError(503, "DB_NOT_CONFIGURED", "База данных для личного кабинета не настроена.");
  }

  let body: { phone?: string; pin?: string };
  try {
    body = (await request.json()) as { phone?: string; pin?: string };
  } catch {
    return phoneAuthError(400, "invalid_json", "Некорректный JSON.");
  }

  const result = await loginPhoneUser({
    phone: body.phone ?? "",
    pin: body.pin ?? "",
  });

  if (!result.ok) {
    const status =
      result.code === "db_not_configured"
        ? 503
        : result.code === "invalid_phone" || result.code === "invalid_pin"
          ? 400
          : result.code === "phone_not_found" || result.code === "invalid_credentials"
            ? 401
            : 500;
    return phoneAuthError(status, result.code, result.message);
  }

  return createPhoneAuthSuccessResponse(result.user);
}
