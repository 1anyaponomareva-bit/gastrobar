/** Public guest-site paths (formerly under `/poster-test`). */
export const POSTER_TEST_ROOT = "/";

export const POSTER_TEST_BAR_PATH = "/bar";

export const POSTER_TEST_FOOD_PATH = "/food";

export const POSTER_TEST_COMBO_PATH = "/food?section=combo";

export const POSTER_TEST_ACCOUNT_PATH = "/account";

export const POSTER_TEST_LOGIN_PATH = "/login";

export const POSTER_TEST_MERCHANT_PATH = "/merchant";

export const POSTER_TEST_LEGACY_ROOT = "/poster-test";

export function posterTestUserPath(qrSlug: string): string {
  return `/u/${qrSlug}`;
}

export const POSTER_TEST_BANNER_HEIGHT_PX = 0;

const GUEST_EXACT_PATHS = new Set([
  POSTER_TEST_ROOT,
  POSTER_TEST_BAR_PATH,
  POSTER_TEST_FOOD_PATH,
  POSTER_TEST_ACCOUNT_PATH,
  POSTER_TEST_LOGIN_PATH,
  POSTER_TEST_MERCHANT_PATH,
]);

function pathnameOnly(path: string): string {
  const withoutHash = path.split("#")[0] ?? path;
  const pathname = withoutHash.split("?")[0] ?? withoutHash;
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

export function toPublicGuestHref(href: string): string {
  const hashIndex = href.indexOf("#");
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : "";
  const withoutHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
  const searchIndex = withoutHash.indexOf("?");
  const search = searchIndex >= 0 ? withoutHash.slice(searchIndex) : "";
  const pathname = pathnameOnly(searchIndex >= 0 ? withoutHash.slice(0, searchIndex) : withoutHash);

  if (pathname === POSTER_TEST_LEGACY_ROOT) {
    return `${POSTER_TEST_ROOT}${search}${hash}`;
  }
  if (pathname.startsWith(`${POSTER_TEST_LEGACY_ROOT}/`)) {
    const rest = pathname.slice(POSTER_TEST_LEGACY_ROOT.length) || POSTER_TEST_ROOT;
    return `${rest}${search}${hash}`;
  }
  return `${pathname}${search}${hash}`;
}

export function isPosterTestPath(path: string): boolean {
  const pathname = pathnameOnly(path);
  if (pathname === POSTER_TEST_LEGACY_ROOT || pathname.startsWith(`${POSTER_TEST_LEGACY_ROOT}/`)) {
    return true;
  }
  if (GUEST_EXACT_PATHS.has(pathname)) return true;
  return pathname.startsWith("/u/");
}

export function isPosterTestMerchantPath(path: string): boolean {
  const pathname = pathnameOnly(toPublicGuestHref(path));
  return pathname === POSTER_TEST_MERCHANT_PATH || pathname.startsWith(`${POSTER_TEST_MERCHANT_PATH}/`);
}

/** Food/bar menus embed flags + profile in the logo header instead of the floating top bar. */
export function isPosterTestIntegratedHeaderPath(path: string): boolean {
  const pathname = pathnameOnly(toPublicGuestHref(path));
  return pathname === POSTER_TEST_BAR_PATH || pathname === POSTER_TEST_FOOD_PATH;
}

/** Same-origin guest return URLs only. Maps old `/poster-test/...` links onto the clean paths. */
export function sanitizePosterTestReturnTo(raw: string | null | undefined): string {
  if (!raw) return POSTER_TEST_ACCOUNT_PATH;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("://")) {
    return POSTER_TEST_ACCOUNT_PATH;
  }
  const mapped = toPublicGuestHref(raw);
  const pathname = pathnameOnly(mapped);
  if (!isPosterTestPath(pathname)) return POSTER_TEST_ACCOUNT_PATH;
  return mapped;
}
