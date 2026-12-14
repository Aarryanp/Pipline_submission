"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// A thin bar along the top that starts the moment you click a link to
// another screen, and finishes when that screen arrives. So a click always
// answers straight away, even while the server is still getting the data.
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = pathname + (search ? `?${search}` : "");
  // The address you clicked away from; null when nothing is loading.
  const [from, setFrom] = useState<string | null>(null);
  const state = from === null ? "idle" : from === here ? "going" : "done";

  // The new screen is here: the bar fills, fades, then resets.
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setFrom(null), state === "done" ? 350 : 15000); // never stuck on screen
    return () => clearTimeout(t);
  }, [state]);

  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      setFrom(location.pathname + location.search);
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, []);

  return <div aria-hidden data-state={state} className="nav-progress" />;
}
