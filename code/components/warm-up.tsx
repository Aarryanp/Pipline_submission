"use client";

import { useEffect } from "react";

// The server sleeps when nobody has used it for a while, and the first screen
// after that can take a few seconds (measured 7 Dec: Clients 6 s cold, about
// 0.6 s warm). So once per visit, a few seconds after the first page has
// loaded, this quietly loads the main screens in the background (a HEAD
// request only gets the saved outline, so the full page is read) to wake the
// server before you tap them. Skipped on data saver.
// Screens that only read saved data (Home and Opportunities can start
// background listing reads, which spend Olostep credits, so they are left out;
// the server they share wakes up either way).
const SCREENS = ["/pipeline", "/profile"];

export function WarmUp() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    try {
      if (sessionStorage.getItem("pp-warm")) return;
      sessionStorage.setItem("pp-warm", "1");
    } catch {}
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const here = location.pathname;
    const go = async () => {
      for (const s of SCREENS) {
        if (s === here) continue;
        const res = await fetch(s, { cache: "no-store", credentials: "same-origin", priority: "low" } as RequestInit).catch(() => null);
        await res?.text().catch(() => null);
      }
    };
    const t = setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(() => void go()) : void go()), 2500);
    return () => clearTimeout(t);
  }, []);
  return null;
}
