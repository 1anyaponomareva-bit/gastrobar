import { randomBytes } from "crypto";
import type { Bonus, BonusType } from "@/services/bonusService";
import { getPosterTestAdminClient } from "@/lib/poster-test-auth/db";
import {
  isLuckyWheelBonusHoursOpen,
  isLuckyWheelTestPeriodOpen,
  LUCKY_WHEEL_SECTORS,
  luckyWheelBonusTypeForPrize,
  luckyWheelDayBudget,
  luckyWheelNavCategoryForPrize,
  effectiveLuckyWheelWinStatus,
  luckyWheelWinIsCurrentlyActive,
  normalizeLuckyWheelConfig,
  type LuckyWheelConfig,
  type LuckyWheelPrizeKind,
  type LuckyWheelVisitKind,
  type LuckyWheelVisitReason,
  type LuckyWheelWinStatus,
} from "@/lib/poster-test-auth/luckyWheelConfig";
import {
  costForLuckyWheelPrize,
  luckyWheelResolveSegmentIndex,
  luckyWheelTesterSectorWeights,
  msUntilNextLuckyWheelSpin,
  pickLuckyWheelSector,
} from "@/lib/poster-test-auth/luckyWheelEngine";

export type LuckyWheelWinView = {
  id: string;
  winId: string;
  publicId: string;
  confirmToken: string;
  type: BonusType;
  prizeKind: LuckyWheelPrizeKind;
  title: string;
  productId: null;
  navBarCategory: "tincture" | "beer" | "cocktail" | "all" | null;
  createdAt: number;
  expiresAt: number;
  redeemed: boolean;
  status: LuckyWheelWinStatus;
  costVnd: number;
};

export type LuckyWheelOutcome = {
  segmentIndex: number;
  segmentId: string;
  prizeKind: LuckyWheelPrizeKind | null;
  isLoss: boolean;
  spunAt: number;
  win: LuckyWheelWinView | null;
};

export type LuckyWheelStatus = {
  canSpin: boolean;
  msUntilNextSpin: number;
  promotionOpen: boolean;
  bonusHoursOpen: boolean;
  lastResult: LuckyWheelOutcome | null;
  activeWin: LuckyWheelWinView | null;
  latestWin: LuckyWheelWinView | null;
};

function asBonusType(value: unknown): BonusType {
  const allowed: BonusType[] = [
    "wheel_tincture",
    "wheel_beer",
    "wheel_cocktail",
    "wheel_d50_cocktail",
    "wheel_d50_tincture",
    "wheel_jackpot",
  ];
  return allowed.includes(value as BonusType) ? (value as BonusType) : "wheel_tincture";
}

export function winRowToView(row: Record<string, unknown>, includeToken: boolean): LuckyWheelWinView | null {
  const prizeKind = String(row.prize_kind ?? row.prizeKind ?? "") as LuckyWheelPrizeKind;
  if (!prizeKind) return null;
  const createdAt =
    typeof row.createdAt === "number"
      ? row.createdAt
      : Date.parse(String(row.won_at ?? row.wonAt ?? "")) || Date.now();
  const expiresAt =
    typeof row.expiresAt === "number"
      ? row.expiresAt
      : Date.parse(String(row.expires_at ?? "")) || createdAt;
  const status =
    effectiveLuckyWheelWinStatus(String(row.status ?? "active"), expiresAt) ?? "expired";
  return {
    id: String(row.public_id ?? row.publicId ?? row.id ?? ""),
    winId: String(row.id ?? row.winId ?? ""),
    publicId: String(row.public_id ?? row.publicId ?? row.id ?? ""),
    confirmToken: includeToken ? String(row.confirm_token ?? row.confirmToken ?? "") : "",
    type: asBonusType(row.type ?? luckyWheelBonusTypeForPrize(prizeKind)),
    prizeKind,
    title: prizeKind,
    productId: null,
    navBarCategory: luckyWheelNavCategoryForPrize(prizeKind),
    createdAt,
    expiresAt,
    redeemed: status === "redeemed" || row.redeemed === true,
    status,
    costVnd: Number(row.cost_vnd ?? row.costVnd ?? 0) || 0,
  };
}

export function winViewToBonus(win: LuckyWheelWinView | null): Bonus | null {
  if (!win) return null;
  return {
    id: win.publicId,
    type: win.type,
    title: win.title,
    productId: null,
    navBarCategory: win.navBarCategory,
    createdAt: win.createdAt,
    expiresAt: win.expiresAt,
    redeemed: win.redeemed,
  };
}

function parseOutcome(raw: unknown): LuckyWheelOutcome | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const winRaw = data.win && typeof data.win === "object" ? (data.win as Record<string, unknown>) : null;
  return {
    segmentIndex: luckyWheelResolveSegmentIndex(Number(data.segmentIndex), String(data.segmentId ?? "")),
    segmentId: String(data.segmentId ?? "mimo"),
    prizeKind: (data.prizeKind as LuckyWheelPrizeKind | null) ?? null,
    isLoss: data.isLoss === true || !data.prizeKind,
    spunAt: Number(data.spunAt ?? 0) || 0,
    win: winRaw ? winRowToView(winRaw, true) : null,
  };
}

export async function loadLuckyWheelConfig(): Promise<LuckyWheelConfig> {
  const client = getPosterTestAdminClient();
  if (!client) return normalizeLuckyWheelConfig(null);
  const { data } = await client.from("poster_test_wheel_settings").select("config").eq("id", 1).maybeSingle();
  return normalizeLuckyWheelConfig(data?.config ?? null);
}

export async function expireLuckyWheelWins(): Promise<void> {
  const client = getPosterTestAdminClient();
  if (!client) return;
  await client.rpc("poster_test_wheel_expire_wins");
}

async function readLatestWin(userId: string, includeToken: boolean): Promise<LuckyWheelWinView | null> {
  const client = getPosterTestAdminClient();
  if (!client) return null;
  const { data } = await client
    .from("poster_test_wheel_wins")
    .select("*")
    .eq("user_id", userId)
    .order("won_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  return winRowToView(data as Record<string, unknown>, includeToken);
}

export async function getLuckyWheelStatus(
  userId: string,
  options?: { testMode?: boolean },
): Promise<LuckyWheelStatus | null> {
  const client = getPosterTestAdminClient();
  if (!client) return null;
  await expireLuckyWheelWins();
  const config = await loadLuckyWheelConfig();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

  const { data, error } = await client
    .from("poster_test_users")
    .select("wheel_state, wheel_last_result")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return null;

  const lastSpinAt = Number((data.wheel_state as { lastSpinAt?: number } | null)?.lastSpinAt ?? 0) || 0;
  const msUntilNextSpin = msUntilNextLuckyWheelSpin(lastSpinAt, Date.now(), config.spinCooldownHours);
  const latestWin = await readLatestWin(userId, true);
  const activeWin = latestWin && luckyWheelWinIsCurrentlyActive(latestWin) ? latestWin : null;
  const promotionOpen = isLuckyWheelTestPeriodOpen(config, today);
  const bonusHoursOpen = isLuckyWheelBonusHoursOpen(config);
  const testMode = options?.testMode === true;

  return {
    canSpin: testMode ? true : promotionOpen && msUntilNextSpin === 0,
    msUntilNextSpin: testMode ? 0 : msUntilNextSpin,
    promotionOpen,
    bonusHoursOpen,
    lastResult: overlayLatestWinOnOutcome(parseOutcome(data.wheel_last_result), latestWin),
    activeWin,
    latestWin,
  };
}

function overlayLatestWinOnOutcome(
  lastResult: LuckyWheelOutcome | null,
  latestWin: LuckyWheelWinView | null,
): LuckyWheelOutcome | null {
  if (!lastResult?.win || !latestWin) return lastResult;
  if (lastResult.win.publicId !== latestWin.publicId && lastResult.win.winId !== latestWin.winId) {
    return lastResult;
  }
  return {
    ...lastResult,
    win: {
      ...lastResult.win,
      expiresAt: latestWin.expiresAt,
      status: effectiveLuckyWheelWinStatus(latestWin.status, latestWin.expiresAt) ?? latestWin.status,
      redeemed: latestWin.redeemed,
      confirmToken: lastResult.win.confirmToken || latestWin.confirmToken,
    },
  };
}

async function executeLuckyWheelTestSpin(
  userId: string,
  requestId?: string | null,
): Promise<
  | { ok: true; outcome: LuckyWheelOutcome; bonus: Bonus | null; msUntilNextSpin: number }
  | { ok: false; code: "db_error"; msUntilNextSpin: number }
> {
  const client = getPosterTestAdminClient();
  if (!client) return { ok: false, code: "db_error", msUntilNextSpin: 0 };

  await expireLuckyWheelWins();
  const config = await loadLuckyWheelConfig();
  const trimmedRequestId = requestId?.trim() || null;

  if (trimmedRequestId) {
    const { data: existing } = await client
      .from("poster_test_wheel_spins")
      .select("result")
      .eq("user_id", userId)
      .eq("request_id", trimmedRequestId)
      .maybeSingle();
    const existingOutcome = parseOutcome(existing?.result);
    if (existingOutcome) {
      return {
        ok: true,
        outcome: existingOutcome,
        bonus: winViewToBonus(existingOutcome.win),
        msUntilNextSpin: 0,
      };
    }
  }

  const { data: user, error: userError } = await client
    .from("poster_test_users")
    .select("id, wheel_state")
    .eq("id", userId)
    .maybeSingle();
  if (userError || !user) return { ok: false, code: "db_error", msUntilNextSpin: 0 };

  const weights = luckyWheelTesterSectorWeights(config);
  const pickedIndex = pickLuckyWheelSector(weights, Math.random());
  const pickedSector = LUCKY_WHEEL_SECTORS[pickedIndex] ?? LUCKY_WHEEL_SECTORS[0];
  const sector = pickedSector.prizeKind === "jackpot" ? LUCKY_WHEEL_SECTORS[4] : pickedSector;
  const prizeKind = sector.prizeKind;
  const costVnd = prizeKind ? costForLuckyWheelPrize(prizeKind, config) : 0;
  const now = new Date();
  const nowMs = now.getTime();
  const businessDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);

  let winView: LuckyWheelWinView | null = null;
  let winId: string | null = null;

  if (prizeKind) {
    const expiresAt = new Date(nowMs + Math.max(1, config.winExpiryHours) * 60 * 60 * 1000);
    const { data: win, error: winError } = await client
      .from("poster_test_wheel_wins")
      .insert({
        public_id: `GW-${randomBytes(5).toString("hex").toUpperCase()}`,
        confirm_token: randomBytes(32).toString("hex"),
        user_id: userId,
        prize_kind: prizeKind,
        sector_index: sector.index,
        sector_id: sector.id,
        cost_vnd: costVnd,
        status: "active",
        is_test: true,
        won_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .select("*")
      .maybeSingle();
    if (winError || !win) {
      console.error("[lucky-wheel] tester win save failed", winError);
      return { ok: false, code: "db_error", msUntilNextSpin: 0 };
    }
    winId = String(win.id);
    winView = winRowToView(
      {
        ...(win as Record<string, unknown>),
        type: luckyWheelBonusTypeForPrize(prizeKind),
      },
      true,
    );
  }

  const outcome: LuckyWheelOutcome = {
    segmentIndex: sector.index,
    segmentId: sector.id,
    prizeKind,
    isLoss: prizeKind === null,
    spunAt: nowMs,
    win: winView,
  };

  const storedResult = {
    ...outcome,
    test: true,
    win: winView
      ? {
          id: winView.publicId,
          winId: winView.winId,
          publicId: winView.publicId,
          confirmToken: winView.confirmToken,
          type: winView.type,
          prizeKind: winView.prizeKind,
          createdAt: winView.createdAt,
          expiresAt: winView.expiresAt,
          redeemed: false,
          status: "active",
          costVnd: winView.costVnd,
        }
      : null,
  };

  const { error: spinError } = await client.from("poster_test_wheel_spins").insert({
    user_id: userId,
    request_id: trimmedRequestId,
    sector_index: sector.index,
    sector_id: sector.id,
    prize_kind: prizeKind,
    win_id: winId,
    business_date: businessDate,
    result: storedResult,
  });
  if (spinError) {
    console.error("[lucky-wheel] tester spin save failed", spinError);
    return { ok: false, code: "db_error", msUntilNextSpin: 0 };
  }

  const previousState =
    user.wheel_state && typeof user.wheel_state === "object" ? (user.wheel_state as Record<string, unknown>) : {};
  const { error: userUpdateError } = await client
    .from("poster_test_users")
    .update({
      wheel_state: previousState,
      wheel_active_bonus: winView
        ? {
            id: winView.publicId,
            type: winView.type,
            title: winView.title,
            productId: null,
            navBarCategory: winView.navBarCategory,
            createdAt: winView.createdAt,
            expiresAt: winView.expiresAt,
            redeemed: false,
          }
        : null,
      wheel_last_result: storedResult,
      updated_at: now.toISOString(),
    })
    .eq("id", userId);
  if (userUpdateError) {
    console.error("[lucky-wheel] tester user save failed", userUpdateError);
    return { ok: false, code: "db_error", msUntilNextSpin: 0 };
  }

  await client.from("poster_test_wheel_ops").insert({
    op_type: "spin",
    user_id: userId,
    win_id: winId,
    business_date: businessDate,
    amount_vnd: 0,
    details: { test: true, segmentId: sector.id, prizeKind },
  });

  return {
    ok: true,
    outcome,
    bonus: winViewToBonus(winView),
    msUntilNextSpin: 0,
  };
}

export async function executeLuckyWheelSpin(
  userId: string,
  requestId?: string | null,
  options?: { testMode?: boolean },
): Promise<
  | { ok: true; outcome: LuckyWheelOutcome; bonus: Bonus | null; msUntilNextSpin: number }
  | { ok: false; code: "cooldown" | "inactive" | "db_error"; msUntilNextSpin: number; lastResult?: LuckyWheelOutcome | null }
> {
  if (options?.testMode) {
    return executeLuckyWheelTestSpin(userId, requestId);
  }

  const client = getPosterTestAdminClient();
  if (!client) return { ok: false, code: "db_error", msUntilNextSpin: 0 };

  const { data, error } = await client.rpc("poster_test_wheel_spin", {
    p_user_id: userId,
    p_request_id: requestId?.trim() || null,
  });
  if (error || !data) {
    console.error("[lucky-wheel] spin rpc failed", error);
    return { ok: false, code: "db_error", msUntilNextSpin: 0 };
  }
  const payload = data as Record<string, unknown>;
  if (payload.ok !== true) {
    const code = payload.code === "cooldown" || payload.code === "inactive" ? payload.code : "db_error";
    return {
      ok: false,
      code,
      msUntilNextSpin: Number(payload.msUntilNextSpin ?? 0) || 0,
      lastResult: parseOutcome(payload.lastResult),
    };
  }
  const outcome = parseOutcome(payload.outcome);
  if (!outcome) return { ok: false, code: "db_error", msUntilNextSpin: 0 };
  return {
    ok: true,
    outcome,
    bonus: winViewToBonus(outcome.win),
    msUntilNextSpin: Number(payload.msUntilNextSpin ?? 0) || 0,
  };
}

export async function resetLuckyWheelForTester(userId: string): Promise<boolean> {
  const client = getPosterTestAdminClient();
  if (!client) return false;
  await client
    .from("poster_test_wheel_wins")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("status", "active");
  const { error } = await client
    .from("poster_test_users")
    .update({
      wheel_state: { lastSpinAt: 0 },
      wheel_active_bonus: null,
      wheel_last_result: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  return !error;
}

export async function lookupLuckyWheelWin(publicId: string, token?: string | null) {
  const client = getPosterTestAdminClient();
  if (!client) return null;
  await expireLuckyWheelWins();
  const { data } = await client.from("poster_test_wheel_wins").select("*").eq("public_id", publicId).maybeSingle();
  if (!data) return null;
  if (token && String(data.confirm_token) !== token) return null;
  return data as Record<string, unknown>;
}

export async function suggestLuckyWheelRedemption(userId: string) {
  const client = getPosterTestAdminClient();
  if (!client) {
    return { orderId: null, orderNumber: null, paidOrderVnd: 0, visitKind: "unknown" as LuckyWheelVisitKind };
  }

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const start = `${today}T00:00:00+07:00`;
  const { data: orders } = await client
    .from("poster_test_orders")
    .select("id, poster_order_id, total_vnd, status, created_at")
    .eq("user_id", userId)
    .gte("created_at", start)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(1);

  const { count: priorRedeems } = await client
    .from("poster_test_wheel_wins")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "redeemed");

  const { count: priorOrders } = await client
    .from("poster_test_orders")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "completed");

  let visitKind: LuckyWheelVisitKind = "unknown";
  if ((priorRedeems ?? 0) > 0 || (priorOrders ?? 0) > 0) visitKind = "repeat";

  const order = orders?.[0];
  return {
    orderId: order?.id ?? null,
    orderNumber: order?.poster_order_id || order?.id || null,
    paidOrderVnd: 0,
    suggestedOrderTotalVnd: order?.total_vnd ?? null,
    visitKind,
  };
}

export async function redeemLuckyWheelWin(input: {
  publicId: string;
  token: string;
  staffId: string;
  paidOrderVnd?: number;
  orderId?: string | null;
  orderNumber?: string | null;
  visitKind?: LuckyWheelVisitKind;
  visitReason?: LuckyWheelVisitReason;
  visitAt?: string | null;
}) {
  const client = getPosterTestAdminClient();
  if (!client) return { ok: false as const, code: "db_error" };
  const { data, error } = await client.rpc("poster_test_wheel_redeem", {
    p_public_id: input.publicId,
    p_token: input.token,
    p_staff_id: input.staffId,
    p_paid_order_vnd: Math.max(0, Math.floor(input.paidOrderVnd ?? 0)),
    p_order_id: input.orderId || null,
    p_order_number: input.orderNumber || null,
    p_visit_kind: input.visitKind ?? "unknown",
    p_visit_reason: input.visitReason ?? "unspecified",
    p_visit_at: input.visitAt || new Date().toISOString(),
  });
  if (error) {
    console.error("[lucky-wheel] redeem rpc failed", error);
    return { ok: false as const, code: "db_error" };
  }
  return data as { ok: boolean; code?: string; win?: Record<string, unknown> };
}

export async function saveLuckyWheelConfig(config: LuckyWheelConfig, staffId: string) {
  const client = getPosterTestAdminClient();
  if (!client) return false;
  const current = await loadLuckyWheelConfig();
  const next = normalizeLuckyWheelConfig(config);
  const { error } = await client
    .from("poster_test_wheel_settings")
    .update({ config: next, updated_at: new Date().toISOString(), updated_by: staffId })
    .eq("id", 1);
  if (error) return false;
  await client.from("poster_test_wheel_settings_history").insert({
    changed_by: staffId,
    old_config: current,
    new_config: next,
  });
  await client.from("poster_test_wheel_ops").insert({
    op_type: "settings",
    staff_id: staffId,
    amount_vnd: 0,
    details: { changed: true },
  });
  return true;
}

export async function loadLuckyWheelWeek(weekStart?: string) {
  const client = getPosterTestAdminClient();
  if (!client) return null;
  const today = weekStart || new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  await client.rpc("poster_test_wheel_ensure_week", { p_date: today });
  const date = new Date(`${today}T12:00:00+07:00`);
  const isoDow = ((date.getUTCDay() + 6) % 7) + 1;
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() - (isoDow - 1));
  const weekStartIso = monday.toISOString().slice(0, 10);
  const { data } = await client.from("poster_test_wheel_weeks").select("*").eq("week_start", weekStartIso).maybeSingle();
  return data;
}

export async function saveLuckyWheelWeek(weekStart: string, cocktailDays: number[], staffId: string) {
  const client = getPosterTestAdminClient();
  if (!client) return false;
  const unique = [...new Set(cocktailDays.map((d) => Math.floor(d)).filter((d) => d >= 1 && d <= 7))].sort();
  if (unique.length !== 3) return false;
  await client.rpc("poster_test_wheel_ensure_week", { p_date: weekStart });
  const { error } = await client
    .from("poster_test_wheel_weeks")
    .update({ cocktail_days: unique, updated_at: new Date().toISOString(), updated_by: staffId })
    .eq("week_start", weekStart);
  if (error) return false;
  await client.from("poster_test_wheel_settings_history").insert({
    changed_by: staffId,
    old_config: { weekStart },
    new_config: { weekStart, cocktailDays: unique },
  });

  const { data: days } = await client
    .from("poster_test_wheel_days")
    .select("business_date")
    .eq("week_start", weekStart);
  for (const day of days ?? []) {
    const isoDow = ((new Date(`${day.business_date}T12:00:00+07:00`).getUTCDay() + 6) % 7) + 1;
    await client
      .from("poster_test_wheel_days")
      .update({ cocktail_day: unique.includes(isoDow), updated_at: new Date().toISOString() })
      .eq("business_date", day.business_date);
  }
  return true;
}

function unknownIfEmpty<T>(value: T | null | undefined, hasData: boolean): T | "unknown" {
  if (!hasData) return "unknown";
  return (value ?? "unknown") as T | "unknown";
}

function ictDateOffset(baseDate: string, days: number): string {
  const date = new Date(`${baseDate}T12:00:00+07:00`);
  date.setUTCDate(date.getUTCDate() + days);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(date);
}

function spinIsTest(row: { result?: unknown }): boolean {
  const result = row.result && typeof row.result === "object" ? (row.result as { test?: boolean }) : null;
  return result?.test === true;
}

function winIsTest(row: { id?: unknown; is_test?: unknown }, testWinIds: Set<string>): boolean {
  return row.is_test === true || testWinIds.has(String(row.id ?? ""));
}

function publicWinRow(row: Record<string, unknown>) {
  const { confirm_token: _token, confirmToken: _tokenCamel, ...rest } = row;
  return rest;
}

export async function loadLuckyWheelAdminDashboard(fromDate: string, toDate: string) {
  const client = getPosterTestAdminClient();
  const config = await loadLuckyWheelConfig();
  if (!client) {
    return { config, stats: null, history: [], wins: [], receivedPrizes: [], discountSummary: null, ops: [], week: null };
  }
  await expireLuckyWheelWins();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const from = fromDate || today;
  const to = toDate || today;
  const prizeFrom = fromDate || ictDateOffset(today, -13);
  const prizeTo = toDate || today;
  const fromIso = `${from}T00:00:00+07:00`;
  const toIso = `${to}T23:59:59+07:00`;
  const prizeFromIso = `${prizeFrom}T00:00:00+07:00`;
  const prizeToIso = `${prizeTo}T23:59:59+07:00`;

  const [{ data: spins }, { data: wins }, { data: prizeWins }, { data: days }, { data: ops }, { data: history }, week] = await Promise.all([
    client.from("poster_test_wheel_spins").select("id, user_id, sector_id, prize_kind, business_date, spun_at, win_id, result").gte("business_date", from).lte("business_date", to),
    client.from("poster_test_wheel_wins").select("*").gte("won_at", fromIso).lte("won_at", toIso),
    client.from("poster_test_wheel_wins").select("*").gte("won_at", prizeFromIso).lte("won_at", prizeToIso).order("won_at", { ascending: false }).limit(200),
    client.from("poster_test_wheel_days").select("*").gte("business_date", from).lte("business_date", to),
    client.from("poster_test_wheel_ops").select("*").gte("created_at", fromIso).lte("created_at", toIso).order("created_at", { ascending: false }).limit(200),
    client.from("poster_test_wheel_settings_history").select("*").order("changed_at", { ascending: false }).limit(50),
    loadLuckyWheelWeek(today),
  ]);
  const prizeWinIds = [...new Set((prizeWins ?? []).map((row) => String(row.id)))];
  const { data: prizeSpins } = prizeWinIds.length
    ? await client.from("poster_test_wheel_spins").select("win_id, result").in("win_id", prizeWinIds)
    : { data: [] as Array<{ win_id: string | null; result: unknown }> };
  const { data: todayRow } = await client
    .from("poster_test_wheel_days")
    .select("*")
    .eq("business_date", today)
    .maybeSingle();

  const spinRows = (spins ?? []).filter((row) => !spinIsTest(row));
  const testWinIds = new Set(
    [...(spins ?? []), ...(prizeSpins ?? [])]
      .filter((row) => spinIsTest(row) && row.win_id)
      .map((row) => String(row.win_id)),
  );
  const winRows = (wins ?? []).filter((row) => !winIsTest(row, testWinIds) && row.status !== "cancelled");
  const uniqueUsers = new Set(spinRows.map((row) => row.user_id)).size;
  const usersWhoWon = new Set(winRows.map((row) => row.user_id)).size;
  const redeemed = winRows.filter((row) => row.status === "redeemed");
  const expired = winRows.filter((row) => row.status === "expired");
  const unused = winRows.filter((row) => row.status === "active" || row.status === "expired");
  const sectorStats: Record<string, number> = {};
  for (const spin of spinRows) {
    sectorStats[spin.sector_id] = (sectorStats[spin.sector_id] ?? 0) + 1;
  }
  const reserved = (days ?? []).reduce((sum, day) => sum + Number(day.reserved_free_cost_vnd ?? 0), 0);
  const redeemedCost = redeemed.reduce((sum, win) => sum + Number(win.cost_vnd ?? 0), 0);
  const paidSum = redeemed.reduce((sum, win) => sum + Number(win.paid_order_vnd ?? 0), 0);
  const paidRecipients = redeemed.filter((win) => Number(win.paid_order_vnd ?? 0) > 0);
  const noExtra = redeemed.filter((win) => Number(win.paid_order_vnd ?? 0) === 0).length;
  const specific = redeemed.filter((win) => win.visit_reason === "specific").length;
  const anyway = redeemed.filter((win) => win.visit_reason === "anyway").length;
  const firstVisit = redeemed.filter((win) => win.visit_kind === "first").length;
  const repeatVisit = redeemed.filter((win) => win.visit_kind === "repeat").length;
  const unknownVisit = redeemed.filter((win) => !win.visit_kind || win.visit_kind === "unknown").length;
  const todayIsoDow = ((new Date(`${today}T12:00:00+07:00`).getUTCDay() + 6) % 7) + 1;
  const cocktailDays = Array.isArray(week?.cocktail_days) ? (week.cocktail_days as number[]) : [];
  const cocktailDay = todayRow ? Boolean(todayRow.cocktail_day) : cocktailDays.includes(todayIsoDow);
  const dayBudget = luckyWheelDayBudget(config, cocktailDay);
  const reservedToday = Number(todayRow?.reserved_free_cost_vnd ?? 0);

  const stats = {
    spins: spinRows.length,
    uniqueUsers,
    repeatSpins: Math.max(0, spinRows.length - uniqueUsers),
    usersWhoWon,
    usersWhoRedeemed: new Set(redeemed.map((row) => row.user_id)).size,
    winsIssued: winRows.length,
    winsRedeemed: redeemed.length,
    winsExpired: expired.length,
    unusedWinPercent: winRows.length ? Math.round((unused.length / winRows.length) * 1000) / 10 : "unknown",
    spinToRedemption: spinRows.length ? Math.round((redeemed.length / spinRows.length) * 1000) / 10 : "unknown",
    redemptionConversion: winRows.length ? Math.round((redeemed.length / winRows.length) * 1000) / 10 : "unknown",
    sectorStats,
    reservedBudgetVnd: reserved,
    actualRedeemedCostVnd: redeemedCost,
    remainingDailyBudgetVnd: Math.max(0, dayBudget - reservedToday),
    availableDailyBudgetVnd: dayBudget,
    availableWeeklyBudgetVnd: config.weeklyBudgetVnd,
    remainingWeeklyBudgetVnd: Math.max(0, config.weeklyBudgetVnd - Number(week?.reserved_free_cost_vnd ?? 0)),
    paidOrdersAtRedemptionVnd: paidSum,
    averagePaidCheck: paidRecipients.length ? Math.round(paidSum / paidRecipients.length) : "unknown",
    visitsWithNoExtraPurchase: noExtra,
    extraPurchaseShare: redeemed.length ? Math.round((paidRecipients.length / redeemed.length) * 1000) / 10 : "unknown",
    acquiredVisitCost:
      specific > 0 ? Math.round(redeemedCost / specific) : "unknown",
    discountIssued: winRows.filter((win) => String(win.prize_kind).startsWith("discount_")).length,
    jackpotIssued: winRows.filter((win) => win.prize_kind === "jackpot").length,
    newVisitors: unknownIfEmpty(firstVisit, redeemed.length > 0),
    repeatVisitors: unknownIfEmpty(repeatVisit, redeemed.length > 0),
    cameForWin: unknownIfEmpty(specific, redeemed.some((win) => win.visit_reason && win.visit_reason !== "unspecified")),
    plannedAnyway: unknownIfEmpty(anyway, redeemed.some((win) => win.visit_reason && win.visit_reason !== "unspecified")),
    spunWithoutVisit: Math.max(0, uniqueUsers - new Set(redeemed.map((row) => row.user_id)).size),
    unknownVisitKind: unknownVisit,
    extraProfitEstimate: "unknown",
    repeatVisitsAfterFirstRedemption: "unknown" as number | "unknown",
  };

  const redeemedUserIds = [...new Set(redeemed.map((row) => row.user_id))];
  if (redeemedUserIds.length > 0) {
    const { data: allRedeemed } = await client
      .from("poster_test_wheel_wins")
      .select("user_id")
      .eq("status", "redeemed")
      .in("user_id", redeemedUserIds);
    const counts = new Map<string, number>();
    for (const row of allRedeemed ?? []) {
      counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1);
    }
    stats.repeatVisitsAfterFirstRedemption = [...counts.values()].filter((count) => count > 1).length;
  } else {
    stats.repeatVisitsAfterFirstRedemption = 0;
  }

  const prizeRows = (prizeWins ?? []).filter((row) => Boolean(row.prize_kind));
  const prizeUserIds = [...new Set(prizeRows.map((row) => String(row.user_id)).filter(Boolean))];
  const { data: prizeUsers } = prizeUserIds.length
    ? await client.from("poster_test_users").select("id, name, email, phone").in("id", prizeUserIds)
    : { data: [] as Array<{ id: string; name: string | null; email: string | null; phone: string | null }> };
  const prizeUserMap = new Map((prizeUsers ?? []).map((user) => [String(user.id), user]));

  const receivedPrizes = prizeRows.map((row) => {
    const user = prizeUserMap.get(String(row.user_id));
    return {
      id: String(row.id),
      publicId: String(row.public_id ?? ""),
      prizeKind: String(row.prize_kind ?? ""),
      status: String(row.status ?? ""),
      wonAt: String(row.won_at ?? ""),
      expiresAt: String(row.expires_at ?? ""),
      isTest: winIsTest(row, testWinIds),
      userName: user?.name ?? "",
      userPhone: user?.phone ?? "",
      userEmail: user?.email ?? "",
    };
  });

  const discountRows = receivedPrizes.filter((row) => row.prizeKind.startsWith("discount_"));
  const realDiscounts = discountRows.filter((row) => !row.isTest);
  const testDiscounts = discountRows.filter((row) => row.isTest);
  const discountSummary = {
    realTotal: realDiscounts.length,
    realCocktail: realDiscounts.filter((row) => row.prizeKind === "discount_cocktail").length,
    realTincture: realDiscounts.filter((row) => row.prizeKind === "discount_tincture").length,
    testTotal: testDiscounts.length,
    testCocktail: testDiscounts.filter((row) => row.prizeKind === "discount_cocktail").length,
    testTincture: testDiscounts.filter((row) => row.prizeKind === "discount_tincture").length,
    realRows: realDiscounts,
    testRows: testDiscounts,
  };

  return {
    config,
    stats,
    history: history ?? [],
    wins: winRows.map((row) => publicWinRow(row as Record<string, unknown>)),
    receivedPrizes,
    discountSummary,
    prizeFrom,
    prizeTo,
    ops: (ops ?? []).filter((row) => {
      const details = row.details && typeof row.details === "object" ? (row.details as { test?: boolean }) : null;
      return details?.test !== true;
    }),
    week,
    today,
  };
}
