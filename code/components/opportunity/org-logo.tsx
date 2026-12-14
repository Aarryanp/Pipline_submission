"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { cn } from "@/lib/utils";

// The organisation's logo from Unstop, or a letter circle when there is none
// or the picture fails to load.
export function OrgLogo({ src, name, className }: { src: string | null; name: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // A picture can fail before the page is interactive, so check once on load.
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setBroken(true);
  }, []);
  if (!src || broken) return <Avatar name={name} className={cn("size-11 rounded-xl", className)} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={img}
      src={src}
      alt=""
      loading="lazy"
      onError={() => setBroken(true)}
      className={cn("size-11 shrink-0 rounded-xl border border-border bg-white object-contain p-1", className)}
    />
  );
}
