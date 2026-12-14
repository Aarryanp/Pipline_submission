"use client";

import { MapPin } from "lucide-react";
import { BIG_CITIES, MORE_CITIES, WORLD_CITIES } from "@/lib/cities";
import { ComboPicker } from "@/components/combo-picker";

// "City": only real cities from the list (lib/cities.ts), so a typo can't
// waste a search. India first, then cities around the world by region.
const groups = [
  { label: "India: big cities", items: BIG_CITIES },
  { label: "India: more cities", items: MORE_CITIES },
  ...WORLD_CITIES,
];

export function CityPicker({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  return (
    <ComboPicker
      id={id}
      value={value}
      onChange={onChange}
      groups={groups}
      icon={MapPin}
      placeholder="Pick a city"
      searchPlaceholder="Search cities"
      emptyText={(typed) => `No city called “${typed}” in our list. Check the spelling, or pick the nearest big city. You can also search a country or region, like “Europe”.`}
    />
  );
}
