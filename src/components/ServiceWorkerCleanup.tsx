"use client";

import { useEffect } from "react";

const DONE_KEY = "gastrobar_sw_cleanup_v3";

/**
 * One-shot cleanup of legacy service workers.
 * Does NOT clear Cache Storage on every visit — that made phones re-download
 * the app and feel very slow. DailyCacheVersionScript still busts on version change.
 */
export function ServiceWorkerCleanup() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem(DONE_KEY) === "1") return;
    } catch {
      /* ignore */
    }

    const run = () => {
      const sw =
        "serviceWorker" in navigator
          ? navigator.serviceWorker
              .getRegistrations()
              .then((regs) => Promise.all(regs.map((r) => r.unregister())))
              .catch(() => undefined)
          : Promise.resolve();
      return sw
        .then(() => {
          try {
            window.localStorage.setItem(DONE_KEY, "1");
          } catch {
            /* ignore */
          }
        })
        .catch(() => undefined);
    };

    if (document.readyState === "complete") void run();
    else window.addEventListener("load", () => void run(), { once: true });
  }, []);

  return null;
}
