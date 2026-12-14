"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { TOUR_START } from "@/lib/pip";
import { coverForTour } from "@/lib/tour-cover";

// A link that starts Pip's tour, with the black cover put up first.
export function TourLink({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <Link href={TOUR_START} onClick={coverForTour} className={className}>
      {children}
    </Link>
  );
}
