"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Interests: short words that steer the Unstop matches ("fintech", "AI").
// Pick from the suggestions or type your own. Saved as several "interest" fields.
export const INTEREST_SUGGESTIONS = ["AI", "Fintech", "Startups", "E-commerce", "Healthcare", "Edtech", "Gaming", "Climate", "Marketing", "Data", "Open source", "Design systems"];

export function InterestsField({ initial, disabled, onChange }: { initial: string[]; disabled?: boolean; onChange?: (list: string[]) => void }) {
  const [list, setListState] = useState<string[]>(initial);
  const setList = (next: string[]) => {
    setListState(next);
    onChange?.(next);
  };
  const [text, setText] = useState("");
  const add = (v: string) => {
    const w = v.trim().replace(/\s+/g, " ").slice(0, 30);
    if (w && !list.some((x) => x.toLowerCase() === w.toLowerCase()) && list.length < 8) setList([...list, w]);
    setText("");
  };
  const remove = (v: string) => setList(list.filter((x) => x !== v));

  return (
    <div className="flex flex-col gap-2.5">
      {list.map((v) => (
        <input key={v} type="hidden" name="interest" value={v} />
      ))}
      <div className="flex flex-wrap gap-2">
        {list.map((v) => (
          <button key={v} type="button" disabled={disabled} onClick={() => remove(v)} className="press flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground">
            {v} <X className="size-3.5" />
          </button>
        ))}
        <span className="flex h-9 items-center rounded-full border-2 border-input bg-card pr-1 pl-3 focus-within:border-primary">
          <input
            value={text}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                add(text);
              }
            }}
            placeholder="Type an interest"
            className="w-32 bg-transparent text-sm outline-none"
          />
          <button type="button" aria-label="Add" disabled={disabled} onClick={() => add(text)} className="flex size-7 items-center justify-center rounded-full text-primary">
            <Plus className="size-4" />
          </button>
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {INTEREST_SUGGESTIONS.filter((s) => !list.some((x) => x.toLowerCase() === s.toLowerCase())).map((s) => (
          <button key={s} type="button" disabled={disabled} onClick={() => add(s)} className={cn("press rounded-full border-2 border-dashed border-input px-2.5 py-0.5 text-xs font-semibold text-muted-foreground hover:border-primary hover:text-primary")}>
            + {s}
          </button>
        ))}
      </div>
    </div>
  );
}
