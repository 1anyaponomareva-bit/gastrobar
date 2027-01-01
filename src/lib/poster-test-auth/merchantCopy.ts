import { translate } from "@/lib/i18n";

/** Staff/admin panel always reads in Russian, independent of the guest language. */
export function merchantT(key: string): string {
  return translate("ru", key);
}

export function formatMerchantDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function luckyWheelPrizeLabel(prizeKind: string | null | undefined): string {
  if (prizeKind === "tincture") return merchantT("bonus_title_wheel_tincture");
  if (prizeKind === "beer") return merchantT("bonus_title_wheel_beer");
  if (prizeKind === "cocktail") return merchantT("bonus_title_wheel_cocktail");
  if (prizeKind === "discount_cocktail") return merchantT("bonus_title_wheel_d50_cocktail");
  if (prizeKind === "discount_tincture") return merchantT("bonus_title_wheel_d50_tincture");
  if (prizeKind === "jackpot") return merchantT("bonus_title_wheel_jackpot");
  return prizeKind ? String(prizeKind) : "—";
}

export function luckyWheelStatusLabel(status: string | null | undefined): string {
  if (status === "active") return merchantT("lucky_wheel_status_active");
  if (status === "redeemed") return merchantT("lucky_wheel_status_redeemed");
  if (status === "expired") return merchantT("lucky_wheel_status_expired");
  if (status === "cancelled") return merchantT("lucky_wheel_status_cancelled");
  return status ? String(status) : "—";
}

export function luckyWheelOpLabel(opType: string | null | undefined): string {
  if (opType === "spin") return merchantT("lucky_wheel_op_spin");
  if (opType === "reserve") return merchantT("lucky_wheel_op_reserve");
  if (opType === "redeem") return merchantT("lucky_wheel_op_redeem");
  if (opType === "settings") return merchantT("lucky_wheel_op_settings");
  if (opType === "expire") return merchantT("lucky_wheel_op_expire");
  return opType ? String(opType) : "—";
}

export function luckyWheelStaffErrorLabel(code: string | null | undefined): string {
  if (code === "not_found") return merchantT("lucky_wheel_staff_not_found");
  if (code === "invalid_token") return merchantT("lucky_wheel_staff_invalid_token");
  if (code === "already_redeemed") return merchantT("lucky_wheel_staff_already_redeemed");
  if (code === "expired") return merchantT("lucky_wheel_staff_expired");
  if (code === "not_active") return merchantT("lucky_wheel_staff_not_active");
  if (code === "redeem_failed" || code === "db_error") return merchantT("lucky_wheel_staff_redeem_error");
  return merchantT("lucky_wheel_staff_redeem_error");
}
