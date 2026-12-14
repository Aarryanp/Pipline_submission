"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";

// Search from any screen. A plain form that opens Opportunities with your words.
// Press / to jump into it. Opportunities has its own search box, so this one hides
// there.
export function TopSearch() {
  const pathname = usePathname();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || el?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (!input.current) return;
      e.preventDefault();
      input.current.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (pathname.startsWith("/opportunities")) return null;
  return (
    <form action="/opportunities" role="search" className="hidden w-[260px] lg:block xl:w-[320px]">
      <label className="flex h-10 items-center gap-2 rounded-full border border-border bg-[var(--nav)] px-4 backdrop-blur-md focus-within:border-foreground/40">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input ref={input} name="q" enterKeyHint="search" placeholder="Search opportunities" aria-label="Search opportunities" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        <kbd className="rounded-md border border-border px-1.5 text-[11px] font-semibold text-muted-foreground">/</kbd>
      </label>
    </form>
  );
}

// Phones: a search icon in the top bar that opens Opportunities.
export function PhoneSearchLink() {
  const pathname = usePathname();
  if (pathname.startsWith("/opportunities")) return null;
  return (
    <Link href="/opportunities" aria-label="Search opportunities" className="press flex size-10 items-center justify-center rounded-full border border-border bg-[var(--nav)] text-muted-foreground backdrop-blur-md hover:text-foreground lg:hidden [&_svg]:size-[18px]">
      <Search />
    </Link>
  );
}
