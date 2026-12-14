"use client";

import { useEffect } from "react";

// Turns on the small helper in public/sw.js once the page has loaded. Only on
// the live site: while building locally it would keep old files around.
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
