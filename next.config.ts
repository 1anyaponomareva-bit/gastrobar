import type { NextConfig } from "next";
import { CANONICAL_ERP_HOST, ERP_WWW_HOST } from "./src/lib/erp/publicPath";

/** Доп. домены для dev (ngrok и т.д.), если пустая страница: ALLOWED_DEV_ORIGINS=мой-туннель.ngrok-free.dev */
const extraDevOrigins =
  process.env.ALLOWED_DEV_ORIGINS?.split(",")
    .map((s) => s.trim())
    .filter(Boolean) ?? [];

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/orders/[id]/pdf": ["./public/fonts/**/*"],
  },
  /**
   * Guest menu lives at `/`, `/bar`, `/food`. Old `/poster-test` URLs redirect
   * onto those clean paths so saved links and QR codes keep working.
   * /schedule is a separate Vercel project.
   */
  async redirects() {
    return [
      { source: "/poster-test", destination: "/", permanent: true },
      { source: "/poster-test/:path*", destination: "/:path*", permanent: true },
    ];
  },
  async rewrites() {
    // beforeFiles runs before the prerendered homepage, so gastrofood.vn/ is the
    // menu stub instead of the cached «Еда / Бар» page. Host-keyed: gastrotruck.org `/` stays static.
    // Do not map `/` or `/stock` to `/erp` — ERP is only `/erp` and `/erp/*`.
    const stubHosts = [CANONICAL_ERP_HOST, ERP_WWW_HOST];
    const stubRewrites = stubHosts.map((host) => ({
      source: "/",
      has: [{ type: "host" as const, value: host }],
      destination: "/coming-soon",
    }));
    return {
      beforeFiles: stubRewrites,
      fallback: [
        { source: "/schedule", destination: "https://gastrofood-schedule.vercel.app/schedule" },
        { source: "/schedule/:path*", destination: "https://gastrofood-schedule.vercel.app/schedule/:path*" },
      ],
    };
  },
  /** PostgREST прокси (если кто-то бьёт в `/supabase-proxy`): `app/supabase-proxy/[[...path]]/route.ts`. */
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos", pathname: "/**" },
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      /** Рубашка и лица карт для игры «Дурак» (deckofcardsapi). */
      { protocol: "https", hostname: "deckofcardsapi.com", pathname: "/**" },
    ],
    /** Колесо и прочие файлы из `public/` для `next/image` (Next.js 15). */
    localPatterns: [
      { pathname: "/koleso.png" },
      { pathname: "/fab-wheel-reference.png" },
      { pathname: "/fab-wheel-won.png" },
      { pathname: "/images/**" },
      { pathname: "/menu/**" },
      { pathname: "/durak.png" },
      { pathname: "/morskboi.png" },
    ],
  },
  /**
   * Dev: разрешить загрузку /_next/* не только с localhost.
   * Иначе с телефона по LAN (http://192.168.x.x:3000) — пустой экран: JS/CSS режутся.
   * Wildcard по октетам как у доменов: 192.168.*.* = любой 192.168.x.y
   * @see https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins
   */
  allowedDevOrigins: [
    "localhost",
    "127.0.0.1",
    "192.168.*.*",
    "10.*.*.*",
    ...Array.from({ length: 16 }, (_, i) => `172.${16 + i}.*.*`),
    "*.ngrok-free.app",
    "*.ngrok-free.dev",
    "*.ngrok.io",
    "*.loca.lt",
    "*.trycloudflare.com",
    ...extraDevOrigins,
  ],
};

export default nextConfig;
