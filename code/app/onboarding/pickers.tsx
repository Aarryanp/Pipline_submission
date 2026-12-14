"use client";

// The pickers on the setup steps. Everything is on the page (no pop-ups):
// tap a chip or a tile to pick it, tap again to drop it, and "Add your own"
// takes anything that isn't listed.

import { useState } from "react";
import {
  BarChart3,
  Briefcase,
  Check,
  Clapperboard,
  Code2,
  Gamepad2,
  GitBranch,
  GraduationCap,
  HandHeart,
  Handshake,
  HeartPulse,
  Leaf,
  Link2,
  MapPin,
  Megaphone,
  Palette,
  Plane,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
  Wallet,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PROJECT_ICONS, ProjectIcon } from "@/components/project-icon";
import {
  CITY_OPTIONS,
  GOAL_OPTIONS,
  INTEREST_OPTIONS,
  MAX_INTERESTS,
  MAX_PROFESSIONS,
  POPULAR_CITIES,
  PROFESSIONS,
  PROFESSION_GROUPS,
  type ProfessionGroup,
  YEAR_OPTIONS,
} from "@/lib/profile-options";
import { cn } from "@/lib/utils";
import { cityChoices } from "@/lib/cities";

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const tidy = (v: string) => v.trim().replace(/\s+/g, " ").slice(0, 30);

// ---------- Chips ----------

function Chip({ selected, disabled, onClick, children, dashed }: { selected?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode; dashed?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled && !selected}
      onClick={onClick}
      className={cn(
        "press inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[15px] font-semibold transition-colors disabled:opacity-35",
        selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-foreground/30",
        dashed && !selected && "border-dashed text-muted-foreground hover:text-foreground",
      )}
    >
      {selected && <Check className="pp-pop size-4" strokeWidth={3} />}
      {children}
    </button>
  );
}

function SearchBox({ value, onChange, placeholder, icon: Icon = Search, onEnter }: { value: string; onChange: (v: string) => void; placeholder: string; icon?: LucideIcon; onEnter?: () => void }) {
  return (
    <label className="relative block">
      <Icon className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        enterKeyHint="next"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && value.trim()) {
            e.preventDefault();
            onEnter?.();
          }
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-12 pl-11 text-base"
      />
      {value && (
        <button type="button" aria-label="Clear" onClick={() => onChange("")} className="absolute top-1/2 right-3 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-accent">
          <X className="size-4" />
        </button>
      )}
    </label>
  );
}

// A small "type your own" box that opens from a chip.
function AddOwn({ label, placeholder, onAdd, disabled }: { label: string; placeholder: string; onAdd: (v: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const add = () => {
    if (tidy(text)) onAdd(tidy(text));
    setText("");
    setOpen(false);
  };
  if (!open)
    return (
      <Chip dashed disabled={disabled} onClick={() => setOpen(true)}>
        <Plus className="size-4" /> {label}
      </Chip>
    );
  return (
    <span className="flex w-full items-center gap-2">
      <Input
        autoFocus
        enterKeyHint="done"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          }
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 flex-1"
      />
      <Button type="button" onClick={add} disabled={!tidy(text)} className="h-11 rounded-full">
        Add
      </Button>
    </span>
  );
}

// ---------- What do you do? ----------
// First "I'm a…" (pick all that fit), then, under each one picked, the
// specific kinds (optional). "Something else" opens more fields and "Add
// your own".

const GROUP_ICONS: Record<string, LucideIcon> = { student: GraduationCap, developer: Code2, designer: Palette, marketer: Megaphone, business: Briefcase, engineer: Wrench, other: Sparkles };

export function ProfessionPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const full = value.length >= MAX_PROFESSIONS;
  const known = new Set(PROFESSION_GROUPS.flatMap((g) => [g.value, ...g.items.map((i) => i.value)]));
  const own = value.filter((v) => !known.has(v));
  const otherGroup = PROFESSION_GROUPS.find((g) => g.value === "other")!;
  const [otherOpen, setOtherOpen] = useState(own.length > 0 || otherGroup.items.some((i) => value.includes(i.value)));

  const isOn = (g: ProfessionGroup) => (g.value === "other" ? otherOpen : value.includes(g.value));
  const toggleGroup = (g: ProfessionGroup) => {
    if (g.value === "other") {
      // Closing "Something else" drops what was picked inside it.
      if (otherOpen) onChange(value.filter((v) => !otherGroup.items.some((i) => i.value === v) && known.has(v)));
      setOtherOpen(!otherOpen);
      return;
    }
    if (value.includes(g.value)) onChange(value.filter((v) => v !== g.value && !g.items.some((i) => i.value === v)));
    else if (!full) onChange([...value, g.value]);
  };
  const pick = (v: string) => (value.includes(v) || !full) && onChange(toggle(value, v));
  const addOwn = (text: string) => {
    const match = PROFESSIONS.find((p) => p.label.toLowerCase() === text.toLowerCase() || p.role.toLowerCase() === text.toLowerCase());
    const v = match?.value ?? text;
    if (!value.some((x) => x.toLowerCase() === v.toLowerCase()) && !full) onChange([...value, v]);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="mb-2 text-sm font-semibold text-muted-foreground">I&apos;m a…</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PROFESSION_GROUPS.map((g) => {
            const on = isOn(g);
            const Icon = GROUP_ICONS[g.value] ?? Sparkles;
            return (
              <button
                key={g.value}
                type="button"
                aria-pressed={on}
                disabled={full && !on && g.value !== "other"}
                onClick={() => toggleGroup(g)}
                className={cn(
                  "press press-soft flex min-h-[76px] flex-col items-start justify-between gap-2 rounded-xl border p-3 text-left text-[15px] font-bold leading-tight transition-colors disabled:opacity-35",
                  on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-foreground/30",
                )}
              >
                <span className="flex w-full items-center justify-between">
                  <Icon className="size-5" />
                  {on && <Check className="pp-pop size-4" strokeWidth={3} />}
                </span>
                {g.label}
              </button>
            );
          })}
        </div>
      </div>

      {PROFESSION_GROUPS.filter(isOn).map((g) => (
        <div key={g.value} className="pp-step-fwd rounded-card border border-border bg-card p-4">
          <p className="text-[15px] font-bold">{g.ask}</p>
          <p className="mb-3 text-sm text-muted-foreground">{g.value === "other" ? "Pick one, or add your own." : "Optional. Pick any that fit."}</p>
          <div className="flex flex-wrap gap-2">
            {g.items.map((p) => (
              <Chip key={p.value} selected={value.includes(p.value)} disabled={full} onClick={() => pick(p.value)}>
                {p.label}
              </Chip>
            ))}
            {g.value === "other" &&
              own.map((v) => (
                <Chip key={v} selected onClick={() => onChange(value.filter((x) => x !== v))}>
                  {v}
                </Chip>
              ))}
            {g.value === "other" && <AddOwn label="Add your own" placeholder="Like nursing, or interior design" disabled={full} onAdd={addOwn} />}
          </div>
        </div>
      ))}

      {full && <p className="text-sm text-muted-foreground">That&apos;s {MAX_PROFESSIONS}, the most you can pick. Tap one to drop it.</p>}
    </div>
  );
}

// ---------- What are you looking for? ----------

const GOAL_ICONS: Record<string, LucideIcon> = { freelance: Handshake, internship: GraduationCap, job: Briefcase };

export function GoalPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-col gap-2.5">
      {GOAL_OPTIONS.map((g) => {
        const on = value.includes(g.value);
        const Icon = GOAL_ICONS[g.value];
        return (
          <button
            key={g.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(toggle(value, g.value))}
            className={cn(
              "press press-soft flex items-center gap-4 rounded-card border bg-card p-4 text-left transition-colors",
              on ? "border-primary ring-1 ring-primary" : "border-border hover:border-foreground/30",
            )}
          >
            <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full bg-muted transition-colors", on && "bg-primary text-primary-foreground")}>
              <Icon className="size-5" />
            </span>
            <span className="flex-1">
              <span className="block text-[16px] font-bold">{g.label}</span>
              <span className="block text-sm text-muted-foreground">{g.hint}</span>
            </span>
            <span className={cn("flex size-6 items-center justify-center rounded-full border-2 transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
              {on && <Check className="pp-pop size-3.5" strokeWidth={3} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- Where are you based? ----------

// Popular Indian cities first, then the rest of India and the world.
const ALL_CITY_CHOICES = cityChoices(CITY_OPTIONS);

export function CityPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  // The box keeps showing the city you picked (Aarryan, 6 Dec: it used to
  // empty itself, which looked like the choice was lost).
  const [query, setQuery] = useState(value);
  const q = query.trim().toLowerCase();
  const matches = q ? ALL_CITY_CHOICES.filter((c) => c.toLowerCase().includes(q)).sort((a, b) => Number(!a.toLowerCase().startsWith(q)) - Number(!b.toLowerCase().startsWith(q))).slice(0, 6) : [];
  const exact = ALL_CITY_CHOICES.some((c) => c.toLowerCase() === q);
  const choose = (c: string) => {
    const next = value === c ? "" : c;
    onChange(next);
    setQuery(next);
  };
  const typed = tidy(query.replace(/\b\w/g, (m) => m.toUpperCase()));

  return (
    <div className="flex flex-col gap-5">
      <SearchBox value={query} onChange={setQuery} placeholder="Search your city" icon={MapPin} onEnter={() => choose(matches[0] ?? typed)} />
      {q ? (
        <ul className="flex flex-col gap-2">
          {matches.map((c) => (
            <li key={c}>
              <CityRow label={c} selected={value === c} onClick={() => choose(c)} />
            </li>
          ))}
          {!exact && typed.length >= 3 && (
            <li>
              <CityRow label={`Use “${typed}”`} hint="Not in the list? Add the country too, like Pune, India or Austin, USA." add onClick={() => choose(typed)} />
            </li>
          )}
        </ul>
      ) : (
        <div>
          <p className="mb-2 text-sm font-semibold text-muted-foreground">Popular</p>
          <div className="flex flex-wrap gap-2">
            {value && !POPULAR_CITIES.includes(value) && (
              <Chip selected onClick={() => onChange("")}>
                {value}
              </Chip>
            )}
            {POPULAR_CITIES.map((c) => (
              <Chip key={c} selected={value === c} onClick={() => choose(c)}>
                {c}
              </Chip>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">Not here? Search for it above, anywhere in the world.</p>
        </div>
      )}
    </div>
  );
}

function CityRow({ label, hint, selected, add, onClick }: { label: string; hint?: string; selected?: boolean; add?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "press press-soft flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
        selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-foreground/30",
      )}
    >
      {add ? <Plus className="size-[18px] shrink-0" /> : <MapPin className="size-[18px] shrink-0 opacity-60" />}
      <span className="flex-1">
        <span className="block text-[15px] font-semibold">{label}</span>
        {hint && <span className="block text-[13px] text-muted-foreground">{hint}</span>}
      </span>
      {selected && <Check className="size-4" strokeWidth={3} />}
    </button>
  );
}

// ---------- Where are you in your studies? ----------

export function YearPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const list = value && !YEAR_OPTIONS.includes(value) ? [...YEAR_OPTIONS, value] : YEAR_OPTIONS;
  return (
    <div className="grid grid-cols-2 gap-2">
      {list.map((y) => {
        const on = value === y;
        return (
          <button
            key={y}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? "" : y)}
            className={cn(
              "press press-soft flex min-h-14 items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left text-[15px] font-semibold transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-foreground/30",
            )}
          >
            {y}
            {on && <Check className="pp-pop size-4 shrink-0" strokeWidth={3} />}
          </button>
        );
      })}
    </div>
  );
}

// ---------- What are you into? ----------

const INTEREST_ICONS: Record<string, LucideIcon> = {
  AI: Sparkles,
  Fintech: Wallet,
  Startups: Rocket,
  "E-commerce": ShoppingBag,
  Healthcare: HeartPulse,
  Edtech: GraduationCap,
  Gaming: Gamepad2,
  Climate: Leaf,
  "Social impact": HandHeart,
  Data: BarChart3,
  "Open source": GitBranch,
  Cybersecurity: ShieldCheck,
  Media: Clapperboard,
  Travel: Plane,
  Sports: Trophy,
};

export function InterestPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const full = value.length >= MAX_INTERESTS;
  const own = value.filter((v) => !INTEREST_OPTIONS.some((o) => o.toLowerCase() === v.toLowerCase()));
  const add = (text: string) => {
    const known = INTEREST_OPTIONS.find((o) => o.toLowerCase() === text.toLowerCase());
    const v = known ?? text;
    if (!value.some((x) => x.toLowerCase() === v.toLowerCase()) && !full) onChange([...value, v]);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[...INTEREST_OPTIONS, ...own].map((t) => {
          const on = value.includes(t);
          const Icon = INTEREST_ICONS[t] ?? Sparkles;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              disabled={full && !on}
              onClick={() => onChange(toggle(value, t))}
              className={cn(
                "press press-soft flex items-center gap-2.5 rounded-xl border p-2.5 pr-3 text-left text-[15px] font-semibold transition-colors disabled:opacity-35",
                on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-foreground/30",
              )}
            >
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted", on && "bg-primary-foreground/15")}>
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1 leading-tight break-words">{t}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <AddOwn label="Add your own topic" placeholder="Like space, fashion or EVs" disabled={full} onAdd={add} />
      </div>
      <p className="text-sm text-muted-foreground">
        {value.length ? `${value.length} picked. ` : ""}Up to {MAX_INTERESTS}.
      </p>
    </div>
  );
}

// ---------- Describe yourself in one line ----------

export function BioPicker({ value, onChange, suggestions, voice }: { value: string; onChange: (v: string) => void; suggestions: string[]; voice: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      {suggestions.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-muted-foreground">Start from one of these, made from your answers</p>
          <div className="flex flex-col gap-2">
            {suggestions.map((s) => {
              const on = value === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChange(s)}
                  className={cn(
                    "press press-soft flex items-start gap-3 rounded-xl border p-4 text-left text-[15px] leading-snug transition-colors",
                    on ? "border-primary ring-1 ring-primary" : "border-border bg-card hover:border-foreground/30",
                  )}
                >
                  <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2", on ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                    {on && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div>
        <p className="mb-2 text-sm font-semibold text-muted-foreground">{suggestions.length ? "Then make it yours" : "In your own words"}</p>
        <div className="rounded-2xl border bg-card p-1 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value.slice(0, 160))}
            rows={3}
            placeholder="CS student in Nagpur. I build fast, simple websites for small businesses."
            aria-label="One line about you"
            className="block w-full resize-none bg-transparent px-3 pt-2.5 text-base outline-none placeholder:text-muted-foreground"
          />
          <div className="flex items-center justify-between px-2 pb-1.5">
            {voice}
            <span className="text-xs text-muted-foreground tabular-nums">{value.length}/160</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Show your best work ----------

// typed: added by hand, so the link (if any) is typed in the card.
export type Work = { key: number; title: string; one_line: string; link: string; skill_tag: string; typed?: boolean };

// What kind of work a link is, from where it lives.
export function kindOfLink(url: string): string {
  const host = hostOf(url);
  const path = url.toLowerCase();
  if (/(^|\.)(github\.com|gitlab\.com|bitbucket\.org|replit\.com|codepen\.io)$/.test(host)) return "code";
  if (/(^|\.)(behance\.net|dribbble\.com|figma\.com|canva\.com)$/.test(host)) return "design";
  if (/(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/.test(host) || (host.endsWith("instagram.com") && /\/(reel|p)\//.test(path))) return "video";
  if (/(^|\.)(medium\.com|substack\.com|hashnode\.dev|dev\.to|blogspot\.com|wordpress\.com)$/.test(host)) return "content";
  if (/(^|\.)(play\.google\.com|apps\.apple\.com)$/.test(host)) return "app";
  if (/(^|\.)(kaggle\.com|tableau\.com|public\.tableau\.com)$/.test(host)) return "data";
  if (/(^|\.)(arxiv\.org|researchgate\.net|scholar\.google\.com|ieee\.org)$/.test(host)) return "research";
  if (/(^|\.)(linkedin\.com|drive\.google\.com|docs\.google\.com|notion\.site)$/.test(host)) return "other";
  return "web";
}

// A first guess at the name: the repo, the page or the site.
export function titleOfLink(url: string): string {
  const host = hostOf(url);
  const parts = pathOf(url).split("/").filter(Boolean);
  const nice = (s: string) => decodeURIComponent(s).replace(/[-_]+/g, " ").replace(/\.\w+$/, "").replace(/\b\w/g, (m) => m.toUpperCase()).slice(0, 60);
  if (/github\.com|gitlab\.com/.test(host) && parts[1]) return nice(parts[1]);
  if (/behance\.net/.test(host) && parts[0] === "gallery" && parts[2]) return nice(parts[2]);
  if (/medium\.com|dev\.to|substack\.com|hashnode\.dev/.test(host) && parts.length) return nice(parts[parts.length - 1].replace(/-[0-9a-f]{8,}$/, ""));
  const site = host.replace(/^www\./, "").split(".")[0];
  return site ? nice(site) : "";
}

function hostOf(url: string): string {
  try {
    return new URL(withScheme(url)).hostname.toLowerCase();
  } catch {
    return "";
  }
}
function pathOf(url: string): string {
  try {
    return new URL(withScheme(url)).pathname;
  } catch {
    return "";
  }
}
export const withScheme = (url: string) => (/^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`);
const looksLikeLink = (v: string) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(v.trim());

export function WorkList({ items, onChange }: { items: Work[]; onChange: (v: Work[]) => void }) {
  const [link, setLink] = useState("");
  const [bad, setBad] = useState(false);
  const update = (key: number, patch: Partial<Work>) => onChange(items.map((w) => (w.key === key ? { ...w, ...patch } : w)));
  const addLink = () => {
    if (!looksLikeLink(link)) return setBad(true);
    const url = withScheme(link);
    onChange([...items, { key: Date.now(), title: titleOfLink(url), one_line: "", link: url, skill_tag: kindOfLink(url) }]);
    setLink("");
    setBad(false);
  };
  const full = items.length >= 6;

  return (
    <div className="flex flex-col gap-4">
      {!full && (
        <div>
          <div className="flex gap-2">
            <div className="flex-1">
              <SearchBox
                value={link}
                onChange={(v) => {
                  setLink(v);
                  setBad(false);
                }}
                placeholder="Paste a link to something you made"
                icon={Link2}
                onEnter={addLink}
              />
            </div>
            <Button type="button" onClick={addLink} disabled={!link.trim()} className="h-12 rounded-full px-5">
              Add
            </Button>
          </div>
          {bad ? (
            <p className="mt-2 text-sm text-destructive">That doesn&apos;t look like a link. Try something like github.com/you/project.</p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              A website, GitHub repo, Behance or Figma design, YouTube video, app, article, paper. Or{" "}
              <button
                type="button"
                onClick={() => onChange([...items, { key: Date.now(), title: "", one_line: "", link: "", skill_tag: "other", typed: true }])}
                className="font-semibold text-foreground underline underline-offset-4 hover:opacity-70"
              >
                add one without a link
              </button>
              .
            </p>
          )}
        </div>
      )}

      {items.map((w, i) => (
        <div key={w.key} style={{ "--i": i } as React.CSSProperties} className="settle rounded-card border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <ProjectIcon skill={w.skill_tag} className="size-11" />
            <div className="min-w-0 flex-1">
              <input
                value={w.title}
                autoFocus={!w.title}
                onChange={(e) => update(w.key, { title: e.target.value.slice(0, 80) })}
                placeholder="Name it"
                aria-label="Project name"
                className="w-full bg-transparent text-[17px] font-bold outline-none placeholder:text-muted-foreground"
              />
              {!w.typed ? (
                <p className="truncate text-[13px] text-muted-foreground">{w.link.replace(/^https?:\/\/(www\.)?/, "")}</p>
              ) : (
                <input
                  value={w.link}
                  onChange={(e) => update(w.key, { link: e.target.value })}
                  placeholder="Link (optional)"
                  aria-label="Link"
                  inputMode="url"
                  autoCapitalize="off"
                  enterKeyHint="next"
                  className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
                />
              )}
            </div>
            <button type="button" aria-label="Remove" onClick={() => onChange(items.filter((x) => x.key !== w.key))} className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent">
              <X className="size-4" />
            </button>
          </div>
          <Input
            value={w.one_line}
            onChange={(e) => update(w.key, { one_line: e.target.value.slice(0, 140) })}
            placeholder="What it is, and what it did"
            aria-label="What it did"
            className="mt-3 h-11"
          />
          <KindPicker value={w.skill_tag} onChange={(k) => update(w.key, { skill_tag: k })} />
        </div>
      ))}
    </div>
  );
}

// The kind of work, shown as one line; tap to change it.
function KindPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = PROJECT_ICONS.find((k) => k.skill === value) ?? PROJECT_ICONS[0];
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 text-[13px] text-muted-foreground hover:text-foreground">
        Kind: <span className="font-semibold text-foreground">{current.label}</span> · <span className="underline underline-offset-4">change</span>
      </button>
    );
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {PROJECT_ICONS.map((k) => (
        <button
          key={k.skill}
          type="button"
          aria-pressed={value === k.skill}
          onClick={() => {
            onChange(k.skill);
            setOpen(false);
          }}
          className={cn(
            "press rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors",
            value === k.skill ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {k.label}
        </button>
      ))}
    </div>
  );
}
