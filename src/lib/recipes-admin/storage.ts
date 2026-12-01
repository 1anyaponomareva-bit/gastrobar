import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseBackendUrl } from "@/lib/supabase/backend-url";
import type { RecipeOverrides, StoredRecipes } from "@/data/recipes";
import type { StaffCatalog } from "@/data/staffCatalog";
import { normalizePersonName } from "@/lib/orders/person";

const BUCKET = "recipes-admin";
const PHOTOS_BUCKET = "recipes-photos";
const ADMINS_FILE = "admins.json";
const OVERRIDES_FILE = "overrides.json";
const RECIPES_FILE = "recipes.json";
const STAFF_CATALOG_FILE = "staff-catalog.json";
const ORDERS_STAFF_FILE = "orders-staff.json";
export type RecipesAdminAccount = {
  email: string;
  salt: string;
  hash: string;
  createdAt: string;
  name?: string;
};

let client: SupabaseClient | null | undefined;
let bucketReady = false;

function getClient(): SupabaseClient {
  if (client === undefined) {
    const url = getSupabaseBackendUrl();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    client =
      url && key
        ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
        : null;
  }
  if (!client) throw new Error("Supabase service role is not configured");
  return client;
}

async function ensureBucket(supabase: SupabaseClient) {
  if (bucketReady) return;
  const { data } = await supabase.storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await supabase.storage.createBucket(BUCKET, { public: false });
    if (error && !/already exists/i.test(error.message)) throw error;
  }
  bucketReady = true;
}

/** In-memory TTL so kitchen GET /api/recipes/overrides does not re-hit Storage every open. */
const JSON_READ_TTL_MS = 20_000;
const jsonReadCache = new Map<string, { at: number; value: unknown }>();

function rememberJson(file: string, value: unknown) {
  jsonReadCache.set(file, { at: Date.now(), value });
}

function forgetJson(file: string) {
  jsonReadCache.delete(file);
}

/** Reads straight from the storage API with a cache-buster: the SDK download can return a stale CDN copy. */
async function readJson<T>(file: string, fallback: T, opts?: { ttlMs?: number }): Promise<T> {
  const ttl = opts?.ttlMs ?? 0;
  if (ttl > 0) {
    const hit = jsonReadCache.get(file);
    if (hit && Date.now() - hit.at < ttl) return hit.value as T;
  }
  const supabase = getClient();
  await ensureBucket(supabase);
  const url = `${getSupabaseBackendUrl()}/storage/v1/object/authenticated/${BUCKET}/${file}?v=${Date.now()}`;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const response = await fetch(url, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${key}`, apikey: key, "Cache-Control": "no-cache" },
  });
  if (response.status === 400 || response.status === 404) {
    if (ttl > 0) rememberJson(file, fallback);
    return fallback;
  }
  if (!response.ok) throw new Error(`Storage read ${file}: ${response.status}`);
  const parsed = JSON.parse(await response.text()) as T;
  if (ttl > 0) rememberJson(file, parsed);
  return parsed;
}

async function writeJson(file: string, value: unknown) {
  // Keep memory fresh even if the Storage round-trip is slow.
  rememberJson(file, value);
  const supabase = getClient();
  await ensureBucket(supabase);
  // Compact JSON — pretty-print made recipes.json uploads take tens of seconds.
  const body = new Blob([JSON.stringify(value)], { type: "application/json" });
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(file, body, { upsert: true, contentType: "application/json", cacheControl: "0" });
  if (error) {
    forgetJson(file);
    throw error;
  }
}

export function readAdmins() {
  return readJson<RecipesAdminAccount[]>(ADMINS_FILE, []);
}

/** How long a server instance trusts its copy of the admin list for session checks. */
export const ADMIN_LIST_TTL_MS = 60_000;
let adminEmails: { at: number; emails: Promise<Set<string>> } | null = null;

/**
 * Admin emails for session checks. Signed session cookies are verified on every request; the
 * list (only needed to reject deleted accounts) is re-read at most once a minute per instance.
 */
export function readAdminEmails(): Promise<Set<string>> {
  if (!adminEmails || Date.now() - adminEmails.at > ADMIN_LIST_TTL_MS) {
    const emails = readAdmins().then((admins) => new Set(admins.map((admin) => admin.email)));
    adminEmails = { at: Date.now(), emails };
    emails.catch(() => {
      adminEmails = null;
    });
  }
  return adminEmails.emails;
}

export async function writeAdmins(admins: RecipesAdminAccount[]) {
  adminEmails = null;
  await writeJson(ADMINS_FILE, admins);
  adminEmails = null;
}

export function readOverrides() {
  return readJson<RecipeOverrides>(OVERRIDES_FILE, {}, { ttlMs: JSON_READ_TTL_MS });
}

export function writeOverrides(overrides: RecipeOverrides) {
  return writeJson(OVERRIDES_FILE, overrides);
}

export async function readStoredRecipes(): Promise<StoredRecipes> {
  const stored = await readJson<Partial<StoredRecipes>>(RECIPES_FILE, {}, { ttlMs: JSON_READ_TTL_MS });
  return { recipes: stored.recipes ?? [], deleted: stored.deleted ?? [] };
}

export function writeStoredRecipes(stored: StoredRecipes) {
  return writeJson(RECIPES_FILE, stored);
}

/** Drop recipes/overrides memory cache after an explicit publish. */
export function invalidateRecipesStorageCache() {
  forgetJson(RECIPES_FILE);
  forgetJson(OVERRIDES_FILE);
}

export function readStaffCatalog() {
  return readJson<StaffCatalog | null>(STAFF_CATALOG_FILE, null);
}

export function readOrderStaff() {
  return readJson<RecipesAdminAccount[]>(ORDERS_STAFF_FILE, []);
}

export function writeOrderStaff(accounts: RecipesAdminAccount[]) {
  return writeJson(ORDERS_STAFF_FILE, accounts);
}

export async function findAccountByEmail(email: string): Promise<RecipesAdminAccount | undefined> {
  const key = email.trim().toLowerCase();
  if (!key) return undefined;
  try {
    const [admins, staff] = await Promise.all([readAdmins(), readOrderStaff()]);
    return admins.find((row) => row.email === key) ?? staff.find((row) => row.email === key);
  } catch {
    return undefined;
  }
}

export async function displayNameForEmail(email: string): Promise<string> {
  const account = await findAccountByEmail(email);
  return normalizePersonName(account?.name);
}

export async function saveAccountName(email: string, name: string): Promise<boolean> {
  const key = email.trim().toLowerCase();
  const value = normalizePersonName(name);
  if (!key || !value) return false;
  const admins = await readAdmins();
  const adminIndex = admins.findIndex((row) => row.email === key);
  if (adminIndex >= 0) {
    const next = admins.slice();
    next[adminIndex] = { ...admins[adminIndex], name: value };
    await writeAdmins(next);
    return true;
  }
  const staff = await readOrderStaff();
  const staffIndex = staff.findIndex((row) => row.email === key);
  if (staffIndex >= 0) {
    const next = staff.slice();
    next[staffIndex] = { ...staff[staffIndex], name: value };
    await writeOrderStaff(next);
    return true;
  }
  return false;
}

export function writeStaffCatalog(catalog: StaffCatalog) {
  return writeJson(STAFF_CATALOG_FILE, catalog);
}

/** Copy of the Staff file taken once before the shared catalog first overwrites it. */
const STAFF_CATALOG_BACKUP_FILE = "staff-catalog.before-erp.json";

export function readStaffCatalogBackup() {
  return readJson<StaffCatalog | null>(STAFF_CATALOG_BACKUP_FILE, null);
}

export function writeStaffCatalogBackup(catalog: StaffCatalog) {
  return writeJson(STAFF_CATALOG_BACKUP_FILE, catalog);
}

let photosBucketReady = false;

/** Uploads a JPEG to the public photos bucket and returns its public URL. */
export async function uploadRecipePhoto(path: string, jpeg: Buffer): Promise<string> {
  const supabase = getClient();
  if (!photosBucketReady) {
    const { data } = await supabase.storage.getBucket(PHOTOS_BUCKET);
    if (!data) {
      const { error } = await supabase.storage.createBucket(PHOTOS_BUCKET, { public: true });
      if (error && !/already exists/i.test(error.message)) throw error;
    }
    photosBucketReady = true;
  }
  const { error } = await supabase.storage
    .from(PHOTOS_BUCKET)
    .upload(path, jpeg, { upsert: true, contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
  return supabase.storage.from(PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl;
}
