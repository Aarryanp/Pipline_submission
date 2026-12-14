"use client";

import { Store } from "lucide-react";
import { BROAD, GROUPS } from "@/lib/business-types";
import { ComboPicker } from "@/components/combo-picker";

// "Type of business": ten broad kinds (6 Dec: "everything should come under
// Health… otherwise it's so many things to filter"), each with a line of what
// it covers. Searching "vet" finds Health. Anything else can still be typed:
// Olostep searches the web for it.
// 7 Dec: Startups (from Startup India and YC) to ask for work when they
// have no job post. Not a website pitch: its own email.
const groups = [
  { label: "Kinds of business", items: [...GROUPS] },
  { label: "Ask for work", items: ["Startups"] },
];
const hints: Record<string, string> = { ...Object.fromEntries(GROUPS.map((g) => [g, BROAD[g].hint])), Startups: "Startups across India with no job post. Ask if you can help" };

export function BusinessTypePicker({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  return (
    <ComboPicker
      id={id}
      value={value}
      onChange={onChange}
      groups={groups}
      hints={hints}
      icon={Store}
      placeholder="Pick a kind of business"
      searchPlaceholder="Search, or type your own"
      allowCustom={(typed) => `Search for “${typed}”`}
    />
  );
}
