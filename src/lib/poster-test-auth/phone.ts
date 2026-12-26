/** Normalize a guest phone to E.164-like +digits. Vietnam local numbers become +84… */
export function normalizePosterTestPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) digits = digits.slice(2);

  if (digits.startsWith("0") && digits.length === 10) {
    digits = `84${digits.slice(1)}`;
  } else if (digits.length === 9 && /^[35789]/.test(digits)) {
    digits = `84${digits}`;
  }

  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

export function isValidPosterTestPin(pin: string | null | undefined): boolean {
  return typeof pin === "string" && /^\d{4,6}$/.test(pin);
}
