"use client";

import { useSyncExternalStore } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// A section with a Hide / Show button next to its title. The choice is
// remembered on this device, so a student who hid it once keeps it hidden.
export function Fold({ title, storageKey, children }: { title: string; storageKey: string; children: React.ReactNode }) {
  const open = useSyncExternalStore(listen, () => read(storageKey) !== "hidden", () => true);

  function toggle() {
    try {
      localStorage.setItem(storageKey, open ? "hidden" : "shown");
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }

  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
        <button type="button" onClick={toggle} aria-expanded={open} className="press flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          {open ? "Hide" : "Show"}
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {open && <div className="settle">{children}</div>}
    </section>
  );
}

// Reading the remembered choice. Storage can be blocked (private windows):
// then the section just stays open.
const EVENT = "pp-fold";
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function listen(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
