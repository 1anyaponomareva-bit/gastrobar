"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { PosterTestOrderHistory } from "@/components/poster-test/PosterTestOrderHistory";
import { usePosterTestAuth } from "@/components/poster-test/PosterTestAuthProvider";
import { PosterTestBeerClubCard } from "@/components/poster-test/PosterTestBeerClubCard";
import { PosterTestWheelBonusCard } from "@/components/poster-test/PosterTestWheelBonusCard";
import type { PosterTestUser } from "@/lib/poster-test-auth/types";
import { POSTER_TEST_ACCOUNT_PATH } from "@/lib/posterTestRoutes";
import { useTranslation } from "@/lib/useTranslation";

export function PosterTestAccountClient({ user }: { user: PosterTestUser }) {
  const { signOut } = usePosterTestAuth();
  const { t } = useTranslation();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const googleHref = `/api/poster-test/auth/google?returnTo=${encodeURIComponent(POSTER_TEST_ACCOUNT_PATH)}`;

  async function attachPhone(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/poster-test/auth/phone/attach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, pin }),
      });
      const data = (await response.json()) as { success?: boolean; error?: string };
      if (!response.ok || !data.success) {
        setMessage(
          data.error === "phone_taken"
            ? t("poster_test_phone_taken")
            : data.error === "invalid_phone"
              ? t("poster_test_phone_invalid")
              : data.error === "invalid_pin"
                ? t("poster_test_pin_invalid")
                : t("poster_test_phone_failed"),
        );
        return;
      }
      router.refresh();
    } catch {
      setMessage(t("poster_test_phone_failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="poster-test-page-pad-top mx-auto max-w-md px-4 pb-28 pt-6 text-white">
      <section className="poster-test-account-bonuses" aria-labelledby="poster-test-bonuses-title">
        <h1 id="poster-test-bonuses-title" className="poster-test-account-bonuses__title">
          <span aria-hidden="true">🎁</span> {t("poster_test_my_bonuses")}
        </h1>
        <div className="poster-test-account-bonuses__card space-y-4">
          <PosterTestWheelBonusCard />
          <PosterTestBeerClubCard variant="full" />
        </div>
      </section>

      <PosterTestOrderHistory />

      <section className="mt-6 rounded-[24px] border border-white/10 bg-white/[0.05] p-5">
        <h2 className="mb-4 text-xs uppercase tracking-[0.18em] text-white/45">
          {t("poster_test_profile")}
        </h2>
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-white/45">{t("poster_test_name")}</dt>
            <dd className="text-right font-medium text-white/90">{user.name}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/10 pt-3">
            <dt className="text-white/45">Email</dt>
            <dd className="text-right font-medium text-white/90">{user.email ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/10 pt-3">
            <dt className="text-white/45">{t("poster_test_phone_label")}</dt>
            <dd className="text-right font-medium text-white/90">{user.phone ?? "—"}</dd>
          </div>
        </dl>

        {!user.phone ? (
          <form className="mt-5 space-y-3" onSubmit={(event) => void attachPhone(event)}>
            <p className="text-sm leading-relaxed text-white/55">{t("poster_test_attach_phone_hint")}</p>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white outline-none"
              placeholder={t("poster_test_phone_placeholder")}
              required
            />
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
              className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm tracking-[0.3em] text-white outline-none"
              placeholder={t("poster_test_pin_label")}
              minLength={4}
              maxLength={6}
              required
            />
            {message ? <p className="text-sm text-red-200">{message}</p> : null}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-amber-300 px-5 py-3 text-sm font-semibold text-black disabled:opacity-60"
            >
              {busy ? t("poster_test_phone_working") : t("poster_test_attach_phone")}
            </button>
          </form>
        ) : null}

        {!user.email ? (
          <a
            href={googleHref}
            className="mt-4 flex w-full items-center justify-center rounded-2xl border border-white/15 px-5 py-3 text-sm text-white/80"
          >
            {t("poster_test_link_google")}
          </a>
        ) : null}

        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-5 w-full rounded-2xl border border-white/15 px-5 py-3 text-sm text-white/75 transition hover:border-white/30 hover:bg-white/[0.04]"
        >
          {t("poster_test_sign_out")}
        </button>
      </section>
    </div>
  );
}
