"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleSignInButton } from "@/components/poster-test/GoogleSignInButton";
import { usePosterTestAuth } from "@/components/poster-test/PosterTestAuthProvider";
import { getAssetUrl } from "@/lib/appVersion";
import { CONFIG } from "@/lib/config";
import { GASTROBAR_LOGO_WIDTH_PX } from "@/lib/appShellLayout";
import {
  POSTER_TEST_ACCOUNT_PATH,
  POSTER_TEST_BANNER_HEIGHT_PX,
} from "@/lib/posterTestRoutes";
import { useTranslation } from "@/lib/useTranslation";

type PosterTestLoginScreenProps = {
  returnTo?: string;
  errorMessage?: string | null;
};

type LoginMode = "signin" | "register" | "forgot";

function phoneErrorKey(code: string | undefined): string {
  switch (code) {
    case "invalid_phone":
      return "poster_test_phone_invalid";
    case "invalid_pin":
      return "poster_test_pin_invalid";
    case "phone_taken":
      return "poster_test_phone_taken";
    case "phone_not_found":
      return "poster_test_phone_not_found";
    case "invalid_credentials":
      return "poster_test_pin_wrong";
    case "db_schema_missing":
      return "poster_test_phone_schema_missing";
    default:
      return "poster_test_phone_failed";
  }
}

export function PosterTestLoginScreen({
  returnTo = POSTER_TEST_ACCOUNT_PATH,
  errorMessage = null,
}: PosterTestLoginScreenProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { refreshSession } = usePosterTestAuth();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [mode, setMode] = useState<LoginMode>("signin");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const googleHref = `/api/poster-test/auth/google?returnTo=${encodeURIComponent(returnTo)}`;

  async function submitPhone(event: FormEvent) {
    event.preventDefault();
    setPhoneError(null);

    if (mode === "register" && pin !== pinConfirm) {
      setPhoneError(t("poster_test_pin_mismatch"));
      return;
    }

    setPhoneBusy(true);
    try {
      const response = await fetch(
        mode === "register" ? "/api/poster-test/auth/phone/register" : "/api/poster-test/auth/phone/login",
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, pin }),
        },
      );
      const data = (await response.json()) as { success?: boolean; error?: string };
      if (!response.ok || !data.success) {
        setPhoneError(t(phoneErrorKey(data.error)));
        return;
      }
      const sessionUser = await refreshSession();
      if (!sessionUser) {
        setPhoneError(t("poster_test_phone_failed"));
        return;
      }
      router.push(returnTo);
      router.refresh();
    } catch {
      setPhoneError(t("poster_test_phone_failed"));
    } finally {
      setPhoneBusy(false);
    }
  }

  return (
    <main
      className="relative flex min-h-[100dvh] items-center justify-center px-5 py-10 sm:px-6"
      style={{
        paddingTop: `calc(${POSTER_TEST_BANNER_HEIGHT_PX}px + env(safe-area-inset-top, 0px) + 2rem)`,
        paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_-5%,rgba(248,214,109,0.14),transparent_58%),radial-gradient(ellipse_60%_45%_at_100%_100%,rgba(127,180,255,0.08),transparent_50%)]"
        aria-hidden
      />

      <div className="relative z-10 w-full max-w-[420px]">
        <div className="rounded-[28px] border border-white/10 bg-white/[0.04] px-6 py-8 shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-md sm:px-8 sm:py-10">
          <div className="mb-8 flex justify-center">
            <img
              src={getAssetUrl(CONFIG.logoSrc)}
              alt="GASTROBAR"
              width={GASTROBAR_LOGO_WIDTH_PX}
              height={64}
              className="h-14 w-auto max-w-[min(220px,70vw)] object-contain drop-shadow-[0_2px_24px_rgba(0,0,0,0.75)]"
              draggable={false}
            />
          </div>

          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white/45">
              {t("poster_test_bonuses_heading")}
            </p>
            <h1 className="mt-3 text-[1.65rem] font-semibold leading-tight tracking-tight text-white sm:text-[1.75rem]">
              {mode === "forgot" ? t("poster_test_forgot_pin_title") : t("poster_test_login_title")}
            </h1>
            <p className="mt-4 text-sm leading-[1.65] text-white/58 sm:text-[15px]">
              {mode === "forgot" ? t("poster_test_forgot_pin_body") : t("poster_test_login_subtitle")}
            </p>
          </div>

          {errorMessage ? (
            <p
              className="mt-6 rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-center text-sm leading-relaxed text-red-100"
              role="alert"
            >
              {errorMessage}
            </p>
          ) : null}

          {mode === "forgot" ? (
            <div className="mt-8 space-y-4">
              <GoogleSignInButton
                href={googleHref}
                loading={googleLoading}
                onClick={() => setGoogleLoading(true)}
              />
              <p className="text-center text-sm leading-relaxed text-white/55">
                {t("poster_test_forgot_pin_staff")}
              </p>
              <button
                type="button"
                className="w-full rounded-full border border-white/15 px-5 py-3 text-sm text-white/80"
                onClick={() => {
                  setMode("signin");
                  setPhoneError(null);
                }}
              >
                {t("poster_test_back_to_login")}
              </button>
            </div>
          ) : (
            <>
              <div className="mt-8">
                <GoogleSignInButton
                  href={googleHref}
                  loading={googleLoading}
                  onClick={() => setGoogleLoading(true)}
                />
              </div>

              <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-white/35">
                <span className="h-px flex-1 bg-white/10" />
                {t("poster_test_login_or")}
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <form className="space-y-3" onSubmit={(event) => void submitPhone(event)}>
                <label className="block text-left text-xs uppercase tracking-[0.16em] text-white/45">
                  {t("poster_test_phone_label")}
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-amber-200/50"
                    placeholder={t("poster_test_phone_placeholder")}
                    required
                  />
                </label>
                <label className="block text-left text-xs uppercase tracking-[0.16em] text-white/45">
                  {t("poster_test_pin_label")}
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                    value={pin}
                    onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="mt-2 w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm tracking-[0.3em] text-white outline-none focus:border-amber-200/50"
                    placeholder="••••"
                    minLength={4}
                    maxLength={6}
                    required
                  />
                </label>
                {mode === "register" ? (
                  <label className="block text-left text-xs uppercase tracking-[0.16em] text-white/45">
                    {t("poster_test_pin_confirm_label")}
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="new-password"
                      value={pinConfirm}
                      onChange={(event) => setPinConfirm(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      className="mt-2 w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm tracking-[0.3em] text-white outline-none focus:border-amber-200/50"
                      placeholder="••••"
                      minLength={4}
                      maxLength={6}
                      required
                    />
                  </label>
                ) : null}

                {phoneError ? (
                  <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-center text-sm text-red-100" role="alert">
                    {phoneError}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={phoneBusy}
                  className="flex h-[52px] w-full items-center justify-center rounded-full bg-amber-300 px-5 text-[15px] font-semibold text-black disabled:opacity-60"
                >
                  {phoneBusy
                    ? t("poster_test_phone_working")
                    : mode === "register"
                      ? t("poster_test_phone_register")
                      : t("poster_test_phone_signin")}
                </button>
              </form>

              <div className="mt-4 flex flex-col gap-2 text-center text-sm">
                {mode === "signin" ? (
                  <>
                    <button
                      type="button"
                      className="text-amber-200/90"
                      onClick={() => {
                        setMode("register");
                        setPhoneError(null);
                      }}
                    >
                      {t("poster_test_phone_need_account")}
                    </button>
                    <button
                      type="button"
                      className="text-white/50"
                      onClick={() => {
                        setMode("forgot");
                        setPhoneError(null);
                      }}
                    >
                      {t("poster_test_forgot_pin_link")}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="text-amber-200/90"
                    onClick={() => {
                      setMode("signin");
                      setPhoneError(null);
                    }}
                  >
                    {t("poster_test_phone_have_account")}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
