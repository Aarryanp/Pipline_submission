"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

// Entrance motion (titles coming into focus, lists settling in) plays the
// first time you open a screen in a visit. Going back to a screen you've
// already seen shows it straight away: <html data-calm> turns those
// entrances off in globals.css. Resets when the tab is closed.
const KEY = "pp-seen-screens";

export function CalmVisits() {
  const path = usePathname();
  useLayoutEffect(() => {
    const root = document.documentElement;
    let seen: string[] = [];
    try {
      seen = JSON.parse(sessionStorage.getItem(KEY) || "[]");
    } catch {}
    if (seen.includes(path)) root.dataset.calm = "true";
    else {
      delete root.dataset.calm;
      try {
        sessionStorage.setItem(KEY, JSON.stringify([...seen, path].slice(-60)));
      } catch {}
    }
  }, [path]);
  return null;
}
