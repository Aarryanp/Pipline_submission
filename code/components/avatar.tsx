import { cn } from "@/lib/utils";

// A round, colourful circle with the first letter of a business name. The
// colour is picked from the name, so the same business always gets the same one.
const palette = [
  "bg-[#ffe3e3] text-[#c92a2a] dark:bg-[#ff8f8f1f] dark:text-[#ff9b9b]",
  "bg-[#e3fafc] text-[#0b7285] dark:bg-[#66d9e81f] dark:text-[#7fdbe6]",
  "bg-[#fff3bf] text-[#946800] dark:bg-[#ffd43b1f] dark:text-[#f0c75e]",
  "bg-[#e7ecff] text-[#3b5bdb] dark:bg-[#91a7ff1f] dark:text-[#a5b4fc]",
  "bg-[#e6fcf5] text-[#087f5b] dark:bg-[#63e6be1f] dark:text-[#7ee2c0]",
  "bg-[#f3f0ff] text-[#6741d9] dark:bg-[#b197fc1f] dark:text-[#c4b5fd]",
];

export function Avatar({ name, className }: { name: string; className?: string }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden
      className={cn("flex size-11 shrink-0 items-center justify-center rounded-full text-base font-bold", palette[h % palette.length], className)}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
