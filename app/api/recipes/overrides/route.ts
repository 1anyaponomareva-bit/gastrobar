import { NextResponse } from "next/server";
import { applyErpPrepsToStoredRecipes } from "@/lib/erp/publishPrepToStaff";
import { loadState } from "@/lib/erp/stateLoader";
import { prepCategoriesFromErp } from "@/lib/recipes/recipeTabs";
import { readOverrides, readStoredRecipes } from "@/lib/recipes-admin/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RESPONSE_TTL_MS = 20_000;
let responseCache: { at: number; body: string } | null = null;

const cacheHeaders = {
  "Content-Type": "application/json; charset=utf-8",
  // Kitchen can reuse for a short window; publish path still writes fresh Storage.
  "Cache-Control": "private, max-age=20",
};

/** Everything admins changed: amount overrides and stored (created / edited / deleted) recipes. */
export async function GET() {
  try {
    if (responseCache && Date.now() - responseCache.at < RESPONSE_TTL_MS) {
      return new NextResponse(responseCache.body, { status: 200, headers: cacheHeaders });
    }

    const [overrides, stored] = await Promise.all([readOverrides(), readStoredRecipes()]);
    try {
      const state = await loadState(["products", "recipes", "prepTabs"]);
      const prepCategories = prepCategoriesFromErp(state.prepTabs);
      const next = await applyErpPrepsToStoredRecipes(
        stored,
        state.products ?? [],
        state.recipes ?? [],
        state.prepTabs,
      );
      const payload = JSON.stringify({ overrides, stored: next, prepCategories });
      responseCache = { at: Date.now(), body: payload };
      return new NextResponse(payload, { status: 200, headers: cacheHeaders });
    } catch (error) {
      console.error("[recipes] erp merge", error);
      const payload = JSON.stringify({ overrides, stored, prepCategories: [] });
      responseCache = { at: Date.now(), body: payload };
      return new NextResponse(payload, { status: 200, headers: cacheHeaders });
    }
  } catch (error) {
    console.error("[recipes] overrides", error);
    return NextResponse.json(
      { overrides: {}, stored: null, prepCategories: [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
