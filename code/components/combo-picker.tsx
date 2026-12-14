"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

// A drop-down you can search: a button that opens a panel with a search box
// and grouped options. Used for "Type of business" and "City" in Clients.
// allowCustom: typing something not in the list offers it as its own row
// (business types); without it the list is the only choice (cities).
export type ComboGroup = { label: string; items: string[] };

export function ComboPicker({
  id,
  value,
  onChange,
  groups,
  placeholder,
  searchPlaceholder,
  allowCustom,
  emptyText,
  hints,
  icon: Icon,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  groups: ComboGroup[];
  placeholder: string;
  searchPlaceholder: string;
  allowCustom?: (typed: string) => string; // the custom row's label
  emptyText?: (typed: string) => string;
  hints?: Record<string, string>; // a small line under an option, also searched
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => groups.map((g) => ({ ...g, items: g.items.filter((t) => !q || t.toLowerCase().includes(q) || g.label.toLowerCase().includes(q) || Boolean(hints?.[t]?.toLowerCase().includes(q))) })).filter((g) => g.items.length),
    [groups, q, hints],
  );
  const flat = shown.flatMap((g) => g.items);
  const custom = Boolean(allowCustom && q && !flat.some((t) => t.toLowerCase() === q));
  const rows = custom ? [query.trim(), ...flat] : flat;

  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [open]);

  useEffect(() => {
    list.current?.querySelector(`[data-row="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function pick(v: string) {
    onChange(v);
    setOpen(false);
    setQuery("");
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, rows.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (rows[active]) pick(rows[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  let n = custom ? 1 : 0;
  return (
    // While open, this lifts above whatever comes after it on the page.
    <div ref={box} className={cn("relative", open && "z-40")}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          setActive(0);
        }}
        className={cn(
          "flex h-12 w-full items-center gap-2.5 rounded-xl border border-input bg-background px-3.5 text-left text-[15px] transition-colors hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          open && "border-foreground/40",
        )}
      >
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" />}
        <span className={cn("min-w-0 flex-1 truncate font-medium", !value && "font-normal text-muted-foreground")}>{value || placeholder}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
      </button>

      {open && (
        <div className="pp-pop-in absolute inset-x-0 top-full mt-2 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-[0_16px_48px_-12px_rgb(0_0_0/0.35)]">
          <div className="flex items-center gap-2.5 border-b border-border px-4">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKey}
              placeholder={searchPlaceholder}
              role="combobox"
              aria-controls={listId}
              aria-expanded
              aria-activedescendant={rows.length ? `${listId}-${active}` : undefined}
              className="h-12 w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div ref={list} id={listId} role="listbox" className="max-h-[min(340px,50vh)] overflow-y-auto overscroll-contain p-1.5">
            {custom && allowCustom && (
              <Row id={`${listId}-0`} row={0} active={active === 0} selected={false} onPick={() => pick(query.trim())} onHover={() => setActive(0)}>
                <Search className="size-4 text-muted-foreground" /> {allowCustom(query.trim())}
              </Row>
            )}
            {shown.map((g) => (
              <div key={g.label} role="group" aria-label={g.label}>
                <p className="sticky -top-1.5 z-10 -mx-1.5 bg-popover px-4 pt-3 pb-1.5 text-[11px] font-bold tracking-[0.06em] text-muted-foreground uppercase">{g.label}</p>
                {g.items.map((t) => {
                  const r = n++;
                  return (
                    <Row key={t} id={`${listId}-${r}`} row={r} active={active === r} selected={t === value} onPick={() => pick(t)} onHover={() => setActive(r)}>
                      {hints?.[t] ? (
                        <span className="min-w-0">
                          <span className="block truncate">{t}</span>
                          <span className="block truncate text-[12.5px] font-normal text-muted-foreground">{hints[t]}</span>
                        </span>
                      ) : (
                        t
                      )}
                    </Row>
                  );
                })}
              </div>
            ))}
            {!rows.length && <p className="px-3 py-6 text-center text-sm text-muted-foreground">{emptyText ? emptyText(query.trim()) : "Nothing matches."}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ id, row, active, selected, onPick, onHover, children }: { id: string; row: number; active: boolean; selected: boolean; onPick: () => void; onHover: () => void; children: React.ReactNode }) {
  return (
    <div
      id={id}
      data-row={row}
      role="option"
      aria-selected={selected}
      onPointerDown={(e) => e.preventDefault()}
      onClick={onPick}
      onPointerMove={onHover}
      className={cn("flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2.5 text-[15px]", active && "bg-muted", selected && "font-semibold")}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2 truncate">{children}</span>
      {selected && <Check className="size-4 shrink-0" />}
    </div>
  );
}
