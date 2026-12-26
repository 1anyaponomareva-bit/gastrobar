import { createHash, createHmac, randomBytes } from "crypto";
import type { PosterTestAuthProvider, PosterTestUser } from "@/lib/poster-test-auth/types";
import { getPosterTestAdminClient } from "@/lib/poster-test-auth/db";
import { hashPosterTestPin, verifyPosterTestPin } from "@/lib/poster-test-auth/pin";
import { isValidPosterTestPin, normalizePosterTestPhone } from "@/lib/poster-test-auth/phone";

type UserRow = {
  id: string;
  name: string;
  avatar: string | null;
  email: string | null;
  phone: string | null;
  pin_hash: string | null;
  telegram_id: number | null;
  provider: PosterTestAuthProvider;
  role: "guest" | "staff" | "admin";
  bonus_points: number;
  qr_slug: string;
  created_at: string;
  updated_at: string;
};

export type UpsertPosterTestUserResult =
  | { ok: true; user: PosterTestUser }
  | { ok: false; code: "db_not_configured" | "db_schema_missing" | "db_error"; message: string };

function mapUser(row: UserRow): PosterTestUser {
  return {
    id: row.id,
    name: row.name,
    avatar: row.avatar,
    email: row.email,
    phone: row.phone ?? null,
    telegramId: row.telegram_id,
    provider: row.provider,
    role: row.role,
    bonusPoints: row.bonus_points,
    qrSlug: row.qr_slug,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function logDbError(context: string, error: { message?: string; code?: string } | null) {
  if (!error) return;
  console.error(`[poster-test-auth] ${context}:`, error.code ?? "unknown", error.message ?? error);
}

function classifyDbError(error: { message?: string; code?: string } | null): UpsertPosterTestUserResult {
  const message = error?.message ?? "Database error";
  const code = String(error?.code ?? "");
  const missingTable =
    code === "PGRST205" ||
    (/poster_test_users/.test(message) &&
      /does not exist|Could not find the table|schema cache/i.test(message)) ||
    (/(phone|pin_hash)/.test(message) && /does not exist|Could not find|schema cache/i.test(message));

  if (missingTable) {
    return {
      ok: false,
      code: "db_schema_missing",
      message:
        "Table poster_test_users is missing. Apply supabase/sql/poster_test_accounts_apply.sql in Supabase.",
    };
  }

  if (/fetch failed|ENOTFOUND|getaddrinfo/i.test(message)) {
    return {
      ok: false,
      code: "db_error",
      message: `Supabase connection failed: ${message}`,
    };
  }

  return { ok: false, code: "db_error", message };
}

function newQrSlug(): string {
  return randomBytes(16).toString("hex");
}

export async function getPosterTestUserById(userId: string): Promise<PosterTestUser | null> {
  const client = getPosterTestAdminClient();
  if (!client) return null;

  const { data, error } = await client
    .from("poster_test_users")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) return null;
  return mapUser(data as UserRow);
}

export async function getPosterTestUserByQrSlug(slug: string): Promise<PosterTestUser | null> {
  const client = getPosterTestAdminClient();
  if (!client) return null;

  const { data, error } = await client
    .from("poster_test_users")
    .select("*")
    .eq("qr_slug", slug)
    .maybeSingle();

  if (error || !data) return null;
  return mapUser(data as UserRow);
}

export async function upsertGoogleUser(input: {
  email: string;
  name: string;
  avatar?: string | null;
}): Promise<UpsertPosterTestUserResult> {
  const client = getPosterTestAdminClient();
  if (!client) {
    return { ok: false, code: "db_not_configured", message: "Poster-test database is not configured." };
  }

  const email = input.email.trim().toLowerCase();
  const name = input.name.trim() || email.split("@")[0] || "Guest";

  const { data: existing, error: existingError } = await client
    .from("poster_test_users")
    .select("*")
    .eq("email", email)
    .maybeSingle();

  if (existingError) {
    logDbError("upsertGoogleUser select", existingError);
    return classifyDbError(existingError);
  }

  if (existing) {
    const { data, error } = await client
      .from("poster_test_users")
      .update({
        name,
        avatar: input.avatar ?? (existing as UserRow).avatar,
        updated_at: new Date().toISOString(),
      })
      .eq("id", (existing as UserRow).id)
      .select("*")
      .single();
    if (error || !data) {
      logDbError("upsertGoogleUser update", error);
      return classifyDbError(error);
    }
    return { ok: true, user: mapUser(data as UserRow) };
  }

  const { data, error } = await client
    .from("poster_test_users")
    .insert({
      name,
      avatar: input.avatar ?? null,
      email,
      provider: "google",
      role: "guest",
      qr_slug: newQrSlug(),
    })
    .select("*")
    .single();

  if (error || !data) {
    logDbError("upsertGoogleUser insert", error);
    return classifyDbError(error);
  }
  return { ok: true, user: mapUser(data as UserRow) };
}

export async function upsertTelegramUser(input: {
  telegramId: number;
  name: string;
  avatar?: string | null;
}): Promise<UpsertPosterTestUserResult> {
  const client = getPosterTestAdminClient();
  if (!client) {
    return { ok: false, code: "db_not_configured", message: "Poster-test database is not configured." };
  }

  const name = input.name.trim() || "Telegram user";

  const { data: existing, error: existingError } = await client
    .from("poster_test_users")
    .select("*")
    .eq("telegram_id", input.telegramId)
    .maybeSingle();

  if (existingError) {
    logDbError("upsertTelegramUser select", existingError);
    return classifyDbError(existingError);
  }

  if (existing) {
    const { data, error } = await client
      .from("poster_test_users")
      .update({
        name,
        avatar: input.avatar ?? (existing as UserRow).avatar,
        updated_at: new Date().toISOString(),
      })
      .eq("id", (existing as UserRow).id)
      .select("*")
      .single();
    if (error || !data) {
      logDbError("upsertTelegramUser update", error);
      return classifyDbError(error);
    }
    return { ok: true, user: mapUser(data as UserRow) };
  }

  const { data, error } = await client
    .from("poster_test_users")
    .insert({
      name,
      avatar: input.avatar ?? null,
      telegram_id: input.telegramId,
      provider: "telegram",
      role: "guest",
      qr_slug: newQrSlug(),
    })
    .select("*")
    .single();

  if (error || !data) {
    logDbError("upsertTelegramUser insert", error);
    return classifyDbError(error);
  }
  return { ok: true, user: mapUser(data as UserRow) };
}

export type TelegramAuthPayload = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
};

export function verifyTelegramAuth(payload: TelegramAuthPayload, botToken: string): boolean {
  const { hash, ...rest } = payload;
  if (!hash) return false;

  const dataCheckString = Object.entries(rest)
    .filter(([, value]) => value !== undefined && value !== null)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = createHash("sha256").update(botToken).digest();
  const computed = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  if (computed !== hash) return false;

  const maxAgeSeconds = 60 * 60 * 24;
  const now = Math.floor(Date.now() / 1000);
  return now - payload.auth_date <= maxAgeSeconds;
}

export function telegramDisplayName(payload: TelegramAuthPayload): string {
  const full = [payload.first_name, payload.last_name].filter(Boolean).join(" ").trim();
  if (full) return full;
  if (payload.username) return `@${payload.username}`;
  return `Telegram ${payload.id}`;
}

export type PhoneAuthFailure = {
  ok: false;
  code:
    | "db_not_configured"
    | "db_schema_missing"
    | "db_error"
    | "invalid_phone"
    | "invalid_pin"
    | "phone_taken"
    | "phone_not_found"
    | "invalid_credentials"
    | "already_has_phone"
    | "google_email_taken"
    | "google_already_linked";
  message: string;
};

export type PhoneAuthResult = { ok: true; user: PosterTestUser } | PhoneAuthFailure;

function phoneFailure(
  code: PhoneAuthFailure["code"],
  message: string,
): PhoneAuthFailure {
  return { ok: false, code, message };
}

function dbFailure(result: UpsertPosterTestUserResult): PhoneAuthFailure {
  if (result.ok) {
    return phoneFailure("db_error", "Database error");
  }
  return phoneFailure(result.code, result.message);
}

async function getUserRowByPhone(phone: string): Promise<
  | { ok: true; row: UserRow | null }
  | PhoneAuthFailure
> {
  const client = getPosterTestAdminClient();
  if (!client) {
    return phoneFailure("db_not_configured", "Poster-test database is not configured.");
  }

  const { data, error } = await client
    .from("poster_test_users")
    .select("*")
    .eq("phone", phone)
    .maybeSingle();

  if (error) {
    logDbError("getUserRowByPhone", error);
    return dbFailure(classifyDbError(error));
  }

  return { ok: true, row: (data as UserRow | null) ?? null };
}

export async function registerPhoneUser(input: {
  phone: string;
  pin: string;
}): Promise<PhoneAuthResult> {
  const phone = normalizePosterTestPhone(input.phone);
  if (!phone) return phoneFailure("invalid_phone", "Enter a valid phone number.");
  if (!isValidPosterTestPin(input.pin)) {
    return phoneFailure("invalid_pin", "PIN must be 4 to 6 digits.");
  }

  const existing = await getUserRowByPhone(phone);
  if (!existing.ok) return existing;
  if (existing.row) {
    return phoneFailure("phone_taken", "This phone is already registered. Sign in with the PIN.");
  }

  const client = getPosterTestAdminClient();
  if (!client) {
    return phoneFailure("db_not_configured", "Poster-test database is not configured.");
  }

  const { data, error } = await client
    .from("poster_test_users")
    .insert({
      name: `Guest ${phone.slice(-4)}`,
      phone,
      pin_hash: hashPosterTestPin(input.pin),
      provider: "phone",
      role: "guest",
      qr_slug: newQrSlug(),
    })
    .select("*")
    .single();

  if (error || !data) {
    logDbError("registerPhoneUser insert", error);
    if (error?.code === "23505") {
      return phoneFailure("phone_taken", "This phone is already registered. Sign in with the PIN.");
    }
    return dbFailure(classifyDbError(error));
  }

  return { ok: true, user: mapUser(data as UserRow) };
}

export async function loginPhoneUser(input: {
  phone: string;
  pin: string;
}): Promise<PhoneAuthResult> {
  const phone = normalizePosterTestPhone(input.phone);
  if (!phone) return phoneFailure("invalid_phone", "Enter a valid phone number.");
  if (!isValidPosterTestPin(input.pin)) {
    return phoneFailure("invalid_pin", "PIN must be 4 to 6 digits.");
  }

  const existing = await getUserRowByPhone(phone);
  if (!existing.ok) return existing;
  if (!existing.row) {
    return phoneFailure("phone_not_found", "No account for this phone. Create one first.");
  }

  if (!verifyPosterTestPin(input.pin, existing.row.pin_hash)) {
    return phoneFailure("invalid_credentials", "Wrong phone or PIN.");
  }

  return { ok: true, user: mapUser(existing.row) };
}

export async function attachPhonePinToUser(input: {
  userId: string;
  phone: string;
  pin: string;
}): Promise<PhoneAuthResult> {
  const phone = normalizePosterTestPhone(input.phone);
  if (!phone) return phoneFailure("invalid_phone", "Enter a valid phone number.");
  if (!isValidPosterTestPin(input.pin)) {
    return phoneFailure("invalid_pin", "PIN must be 4 to 6 digits.");
  }

  const client = getPosterTestAdminClient();
  if (!client) {
    return phoneFailure("db_not_configured", "Poster-test database is not configured.");
  }

  const current = await getPosterTestUserById(input.userId);
  if (!current) return phoneFailure("db_error", "User not found.");
  if (current.phone) {
    return phoneFailure("already_has_phone", "This account already has a phone login.");
  }

  const existing = await getUserRowByPhone(phone);
  if (!existing.ok) return existing;
  if (existing.row && existing.row.id !== input.userId) {
    return phoneFailure("phone_taken", "This phone is already used by another account.");
  }

  const { data, error } = await client
    .from("poster_test_users")
    .update({
      phone,
      pin_hash: hashPosterTestPin(input.pin),
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.userId)
    .select("*")
    .single();

  if (error || !data) {
    logDbError("attachPhonePinToUser", error);
    if (error?.code === "23505") {
      return phoneFailure("phone_taken", "This phone is already used by another account.");
    }
    return dbFailure(classifyDbError(error));
  }

  return { ok: true, user: mapUser(data as UserRow) };
}

export async function staffResetPhonePin(input: {
  phone: string;
  pin: string;
}): Promise<PhoneAuthResult> {
  const phone = normalizePosterTestPhone(input.phone);
  if (!phone) return phoneFailure("invalid_phone", "Enter a valid phone number.");
  if (!isValidPosterTestPin(input.pin)) {
    return phoneFailure("invalid_pin", "PIN must be 4 to 6 digits.");
  }

  const existing = await getUserRowByPhone(phone);
  if (!existing.ok) return existing;
  if (!existing.row) {
    return phoneFailure("phone_not_found", "No guest account uses this phone.");
  }

  const client = getPosterTestAdminClient();
  if (!client) {
    return phoneFailure("db_not_configured", "Poster-test database is not configured.");
  }

  const { data, error } = await client
    .from("poster_test_users")
    .update({
      pin_hash: hashPosterTestPin(input.pin),
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.row.id)
    .select("*")
    .single();

  if (error || !data) {
    logDbError("staffResetPhonePin", error);
    return dbFailure(classifyDbError(error));
  }

  return { ok: true, user: mapUser(data as UserRow) };
}

export async function linkGoogleAccountToUser(
  userId: string,
  input: { email: string; name: string; avatar?: string | null },
): Promise<PhoneAuthResult> {
  const client = getPosterTestAdminClient();
  if (!client) {
    return phoneFailure("db_not_configured", "Poster-test database is not configured.");
  }

  const email = input.email.trim().toLowerCase();
  const name = input.name.trim() || email.split("@")[0] || "Guest";

  const { data: current, error: currentError } = await client
    .from("poster_test_users")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (currentError) {
    logDbError("linkGoogleAccountToUser current", currentError);
    return dbFailure(classifyDbError(currentError));
  }
  if (!current) return phoneFailure("db_error", "User not found.");

  const currentRow = current as UserRow;
  if (currentRow.email && currentRow.email !== email) {
    return phoneFailure("google_already_linked", "This account is already linked to another Google email.");
  }

  const { data: emailOwner, error: emailError } = await client
    .from("poster_test_users")
    .select("*")
    .eq("email", email)
    .maybeSingle();

  if (emailError) {
    logDbError("linkGoogleAccountToUser email", emailError);
    return dbFailure(classifyDbError(emailError));
  }

  if (emailOwner && (emailOwner as UserRow).id !== userId) {
    return phoneFailure(
      "google_email_taken",
      "This Google account already belongs to another poster-test user.",
    );
  }

  const { data, error } = await client
    .from("poster_test_users")
    .update({
      email,
      name: currentRow.name || name,
      avatar: input.avatar ?? currentRow.avatar,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select("*")
    .single();

  if (error || !data) {
    logDbError("linkGoogleAccountToUser update", error);
    return dbFailure(classifyDbError(error));
  }

  return { ok: true, user: mapUser(data as UserRow) };
}
