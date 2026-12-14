"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Soft page changes into and out of Sign in (6 Dec: "way too instant,
// abrupt"). When you follow a link to /sign-in, or any link away from it,
// the page you're on fades out first, then the next page fades in (the Sign
// in card also rises in on its own). Other links in the app keep their own
// screen-change animations. Nothing here changes where a link goes.
const OUT_MS = 230;
const touchesSignIn = (from: string, to: string) => from !== to && (from === "/sign-in" || to === "/sign-in");

export function PageMoves() {
  const router = useRouter();

  useEffect(() => {
    const html = document.documentElement;
    let timers: number[] = [];
    let frame = 0;
    const clear = () => {
      timers.forEach(clearTimeout);
      timers = [];
      cancelAnimationFrame(frame);
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !touchesSignIn(location.pathname, url.pathname)) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      // Take over this one click: fade out, then go (the link itself doesn't navigate).
      e.preventDefault();
      clear();
      const to = url.pathname;
      router.prefetch(url.pathname + url.search);
      html.classList.remove("pp-page-in");
      html.classList.add("pp-page-out");
      timers.push(
        window.setTimeout(() => {
          router.push(url.pathname + url.search + url.hash);
          // When the new page is in, fade it in.
          const wait = () => {
            if (location.pathname === to) {
              html.classList.remove("pp-page-out");
              html.classList.add("pp-page-in");
              timers.push(window.setTimeout(() => html.classList.remove("pp-page-in"), 450));
            } else frame = requestAnimationFrame(wait);
          };
          frame = requestAnimationFrame(wait);
        }, OUT_MS),
        // Never leave the page faded if something goes wrong.
        window.setTimeout(() => {
          cancelAnimationFrame(frame);
          html.classList.remove("pp-page-out");
        }, 6000),
      );
    };

    // Capture phase: runs before the link's own click handler, which then
    // sees the click was taken and does nothing.
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clear();
    };
  }, [router]);

  return null;
}
