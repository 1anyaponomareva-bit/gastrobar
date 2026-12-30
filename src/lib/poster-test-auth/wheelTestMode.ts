const DEFAULT_WHEEL_TESTER_EMAILS = ["1anyaponomareva@gmail.com"];

function getWheelTesterEmails(): Set<string> {
  const fromEnv =
    process.env.POSTER_TEST_WHEEL_TESTER_EMAILS?.split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean) ?? [];

  return new Set([...DEFAULT_WHEEL_TESTER_EMAILS, ...fromEnv]);
}

/** Глобальный тестовый режим (все пользователи poster-test). */
export function isPosterTestWheelTestModeEnabled(): boolean {
  return process.env.POSTER_TEST_WHEEL_TEST_MODE === "true";
}

type WheelTesterIdentity =
  | string
  | {
      email?: string | null;
      role?: string | null;
    }
  | null
  | undefined;

function testerEmailFrom(identity: WheelTesterIdentity): string | null {
  if (!identity) return null;
  if (typeof identity === "string") return identity.trim().toLowerCase() || null;
  return identity.email?.trim().toLowerCase() || null;
}

/** Сброс и тестовые вращения доступны глобально, админу или email тестировщика. */
export function isPosterTestWheelTestMode(identity?: WheelTesterIdentity): boolean {
  if (isPosterTestWheelTestModeEnabled()) return true;
  if (identity && typeof identity === "object" && identity.role === "admin") return true;
  const normalized = testerEmailFrom(identity);
  if (!normalized) return false;
  return getWheelTesterEmails().has(normalized);
}
