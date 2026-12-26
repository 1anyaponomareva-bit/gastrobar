import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PosterTestBottomNav } from "@/components/poster-test/PosterTestBottomNav";
import { PosterTestLoginScreen } from "@/components/poster-test/PosterTestLoginScreen";
import { getPosterTestSessionUserId } from "@/lib/poster-test-auth/session";
import { getPosterTestUserById } from "@/lib/poster-test-auth/userService";
import { POSTER_TEST_ACCOUNT_PATH, POSTER_TEST_LOGIN_PATH } from "@/lib/posterTestRoutes";

export const metadata: Metadata = {
  title: "Вход — Poster test",
  robots: { index: false, follow: false },
};

function formatLoginError(error: string): string {
  switch (error) {
    case "google_cancelled":
      return "Вход через Google отменён.";
    case "google_failed":
      return "Google не вернул профиль. Проверьте redirect URI в Google Cloud Console.";
    case "db_not_configured":
      return "На сервере не настроена база (SUPABASE_SERVICE_ROLE_KEY).";
    case "db_schema_missing":
      return "Таблица аккаунтов не создана в Supabase. Выполните SQL из supabase/sql/poster_test_accounts_apply.sql.";
    case "db_connection_failed":
      return "Сервер не может подключиться к Supabase. Проверьте NEXT_PUBLIC_SUPABASE_URL в Vercel — возможно, указан удалённый или неверный проект.";
    case "auth_secret_missing":
      return "На сервере не настроен POSTER_TEST_AUTH_SECRET (минимум 32 символа).";
    case "user_create_failed":
      return "Не удалось сохранить пользователя в базе. Попробуйте снова или обратитесь к администратору.";
    case "google_email_taken":
      return "Этот Google-аккаунт уже привязан к другому пользователю.";
    case "google_already_linked":
      return "Этот аккаунт уже привязан к другому Google email.";
    default:
      return `Не удалось войти (${error.replaceAll("_", " ")}). Попробуйте снова.`;
  }
}

export default async function PosterTestLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; error?: string }>;
}) {
  const params = await searchParams;
  const returnTo =
    params.returnTo && params.returnTo.startsWith("/poster-test")
      ? params.returnTo
      : POSTER_TEST_ACCOUNT_PATH;

  const userId = await getPosterTestSessionUserId();
  if (userId) {
    const user = await getPosterTestUserById(userId);
    if (user) {
      redirect(returnTo.startsWith(POSTER_TEST_LOGIN_PATH) ? POSTER_TEST_ACCOUNT_PATH : returnTo);
    }
  }

  return (
    <>
      <PosterTestLoginScreen
        returnTo={returnTo}
        errorMessage={params.error ? formatLoginError(params.error) : null}
      />
      <PosterTestBottomNav />
    </>
  );
}
