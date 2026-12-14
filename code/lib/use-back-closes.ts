"use client";

import { useEffect, useRef } from "react";

// Phones: something that covers the screen (an open listing, an open
// business) is closed by the phone's back gesture or button, instead of
// leaving the whole screen (7 Dec). Opening it adds one step to the
// browser's history; going back takes that step and closes it. Closing it
// another way (the X, a back link) takes the step back out, so back never
// needs two presses. `param` is the address part that names the open item;
// it's taken off again when that happens.
export function useBackCloses(open: boolean, close: () => void, param: string) {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!open || !window.matchMedia("(max-width: 1023px)").matches) return;
    window.history.pushState({ ...(window.history.state ?? {}), ppSheet: true }, "", window.location.href);
    let byBack = false;
    const onPop = () => {
      byBack = true;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (byBack || !window.history.state?.ppSheet) return;
      // Closed with the X or a link: remove the extra step, keeping the
      // address without the open item.
      window.addEventListener(
        "popstate",
        () => {
          const url = new URL(window.location.href);
          url.searchParams.delete(param);
          window.history.replaceState(window.history.state, "", url.pathname + (url.search || ""));
        },
        { once: true },
      );
      window.history.back();
    };
  }, [open, param]);
}
