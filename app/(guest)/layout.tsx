import type { Metadata } from "next";
import { PosterTestShell } from "@/components/poster-test/PosterTestShell";
import { MENU_PWA_METADATA } from "@/lib/menuPwaMetadata";
import "./poster-test-layout.css";

export const metadata: Metadata = {
  title: "GASTROBAR — Выбор меню",
  description: "Выберите раздел: еда или бар.",
  ...MENU_PWA_METADATA,
};

export default function GuestLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <PosterTestShell>{children}</PosterTestShell>;
}
