import { NextResponse } from "next/server";
import { listOrderCatalog, requireOrdersActor, ServerTiming } from "@/lib/erp/supplierOrders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const cacheHeaders = {
  // Kitchen reopens /orders often; catalog is safe to reuse briefly.
  "Cache-Control": "private, max-age=30",
  "Content-Type": "application/json; charset=utf-8",
};

export async function GET(request: Request) {
  const timing = new ServerTiming();
  try {
    await timing.time("auth", () => requireOrdersActor(request));
    const payload = await timing.time("catalog", () => listOrderCatalog(false));
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        ...cacheHeaders,
        "Server-Timing": timing.header(),
      },
    });
  } catch (error) {
    return timing.error(error);
  }
}
