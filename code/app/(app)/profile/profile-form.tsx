"use client";

import { useActionState, useRef, useState } from "react";
import { Camera, ExternalLink, GitBranch, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import type { PortfolioItem, Student } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar } from "@/components/avatar";
import { InterestsField } from "@/components/interests-field";
import { PROJECT_ICONS, ProjectIcon } from "@/components/project-icon";
import { createClient } from "@/lib/supabase/client";
import { CITY_OPTIONS, GOAL_OPTIONS, SKILL_OPTIONS, YEAR_OPTIONS, goalList, professionLabel } from "@/lib/profile-options";
import { cn } from "@/lib/utils";
import { cityChoices } from "@/lib/cities";
import { saveProfile, type SaveState } from "./actions";
import type { ProfileStats } from "@/lib/data";
import { Mark } from "@/components/mark";
import { PipFigure } from "@/components/pip/pip-figure";

// Profile, laid out like LinkedIn: a header with your photo, name and where
// you are; then About, What you're looking for, and Projects. Each part shows
// as finished text, with a pencil to edit it. Everything is one form, so one
// Save keeps all of it (the Save bar appears as soon as something changes).

type Project = { key: number; title: string; skill: string; text: string; link: string; github: string };
type Editing = "head" | "about" | `project-${number}` | null;

export function ProfileForm({ student, portfolio, readOnly, stats }: { student: Student; portfolio: PortfolioItem[]; readOnly: boolean; stats?: ProfileStats }) {
  const [dirty, setDirty] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  // After a good save: close the editors and hide the Save bar.
  const [state, action, pending] = useActionState<SaveState, FormData>(async (prev, data) => {
    const res = await saveProfile(prev, data);
    if (res?.ok) {
      setDirty(false);
      setEditing(null);
    }
    return res;
  }, null);
  const form = useRef<HTMLFormElement>(null);

  const [name, setName] = useState(student.name);
  const [city, setCity] = useState(student.city ?? "");
  const [year, setYear] = useState(student.year_or_grad ?? "");
  const [bio, setBio] = useState(student.bio ?? "");
  const [photo, setPhoto] = useState(student.photo_url ?? "");
  const [projects, setProjects] = useState<Project[]>(
    portfolio.map((p, i) => ({
      key: i,
      title: p.title,
      skill: p.skill_tag ?? "web",
      text: p.one_line ?? "",
      link: p.link ?? "",
      github: p.github_url ?? "",
    })),
  );

  const change = () => !readOnly && setDirty(true);
  const edit = (e: Editing) => !readOnly && setEditing(editing === e ? null : e);
  const skills = student.skill_types.map(professionLabel);
  // Professions picked in setup beyond the eight below stay on as their own chips.
  const otherSkills = student.skill_types.filter((v) => !SKILL_OPTIONS.some((o) => o.value === v));

  const updateProject = (key: number, patch: Partial<Project>) => {
    setProjects(projects.map((p) => (p.key === key ? { ...p, ...patch } : p)));
    change();
  };
  const addProject = () => {
    const key = Date.now();
    setProjects([...projects, { key, title: "", skill: student.skill_types[0] ?? "web", text: "", link: "", github: "" }]);
    setEditing(`project-${key}`);
    change();
  };

  return (
    <form ref={form} action={action} onChange={change} className="flex flex-col gap-4 pb-24">
      {/* Every value goes with the form, whether its part is open or not. */}
      <input type="hidden" name="name" value={name} />
      <input type="hidden" name="city" value={city} />
      <input type="hidden" name="year_or_grad" value={year} />
      <input type="hidden" name="bio" value={bio} />
      <input type="hidden" name="photo_url" value={photo} />
      {projects
        .filter((p) => p.title.trim())
        .map((p) => (
          <span key={p.key} hidden>
            <input type="hidden" name="item_title" value={p.title} />
            <input type="hidden" name="item_skill" value={p.skill} />
            <input type="hidden" name="item_line" value={p.text} />
            <input type="hidden" name="item_link" value={p.link} />
            <input type="hidden" name="item_github" value={p.github} />
          </span>
        ))}

      {/* ---------- Header (6 Dec, look B) ----------
          A clean white card: a rounded photo, your name in two tones, tags
          for what you do, then Pip saying how you're doing and the four
          numbers (landed, applied, events joined, businesses emailed). */}
      <section className="settle overflow-hidden rounded-[28px] border border-border bg-card p-4 shadow-card sm:p-8">
        {/* Phones: smaller photo, name centred beside it, Edit as an icon. */}
        <div className="flex items-center gap-3.5 sm:items-start sm:gap-7">
          <PhotoPicker photo={photo} name={name} readOnly={readOnly} onUploaded={(url) => { setPhoto(url); setDirty(true); }} />
          <div className="min-w-0 flex-1 sm:pt-1">
            {editing !== "head" && (
              <>
                <p className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase sm:text-xs">{[!year || /year|student/i.test(year) ? "Student" : year, city].filter(Boolean).join(" · ")}</p>
                <h2 className="settle mt-1 text-[24px] leading-[1.08] font-extrabold tracking-[-0.03em] break-words sm:text-[46px] sm:leading-[1.02] sm:tracking-[-0.035em]">
                  {(name || "Your name").split(/\s+/)[0]} <span className="text-muted-foreground/55">{(name || "").split(/\s+/).slice(1).join(" ")}</span>
                </h2>
              </>
            )}
          </div>
          {!readOnly && (
            <Button type="button" variant="outline" size="sm" onClick={() => edit("head")} aria-label={editing === "head" ? "Done" : "Edit name, city and year"} className="shrink-0 rounded-full max-sm:size-9 max-sm:px-0">
              <Pencil /> <span className="max-sm:hidden">{editing === "head" ? "Done" : "Edit"}</span>
            </Button>
          )}
        </div>
        {editing === "head" ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Field label="Name" htmlFor="p-name">
              <Input id="p-name" autoComplete="name" autoCapitalize="words" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            </Field>
            <Field label="City" htmlFor="p-city">
              <Input id="p-city" autoComplete="address-level2" list="city-options" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Nagpur" />
              <datalist id="city-options">
                {cityChoices(CITY_OPTIONS).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label="Year, or graduate" htmlFor="p-year">
              <select id="p-year" value={year} onChange={(e) => setYear(e.target.value)} className="h-12 rounded-xl border bg-card px-3 text-[15px]">
                <option value="">Not set</option>
                {[...YEAR_OPTIONS, ...(year && !YEAR_OPTIONS.includes(year) ? [year] : [])].map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </Field>
          </div>
        ) : (
          (skills.length > 0 || year || goalList(student.goal).length > 0) && (
            <div className="mt-4 flex flex-wrap gap-2 sm:mt-3 sm:pl-[calc(8rem+1.75rem)]">
              {[...skills, year, ...goalList(student.goal).map((g) => GOAL_TAG[g])].filter(Boolean).map((t, i) => (
                <span key={t} className="settle rounded-full bg-muted px-3 py-1 text-[13px] font-semibold" style={{ "--i": i + 2 } as React.CSSProperties}>
                  {t}
                </span>
              ))}
            </div>
          )
        )}
        {stats && <Wins stats={stats} />}
      </section>

      {/* ---------- About ---------- */}
      <Card title="About" hint="Businesses see this." onEdit={readOnly ? undefined : () => edit("about")} editing={editing === "about"} index={1}>
        {editing === "about" ? (
          <Textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            autoFocus
            className="min-h-44 text-[15px] leading-relaxed"
            placeholder="Who you are, what you build, what you've done, and what you want to do next."
            aria-label="About you"
          />
        ) : bio ? (
          <p className="text-[15px] leading-relaxed whitespace-pre-line">{bio}</p>
        ) : (
          <Empty onClick={() => edit("about")} readOnly={readOnly}>
            Add a few lines about you
          </Empty>
        )}
      </Card>

      {/* ---------- What you're looking for ---------- */}
      <Card title="What you're looking for" hint="" index={2}>
        <fieldset disabled={readOnly} className="flex flex-col gap-5">
          <Group label="Kind of work">
            {GOAL_OPTIONS.map((g) => (
              <Chip key={g.value} name="goal" value={g.value} label={g.label} defaultChecked={goalList(student.goal).includes(g.value)} />
            ))}
          </Group>
          <Group label="What you offer businesses" hint="Only these get pitched.">
            {SKILL_OPTIONS.map((s) => (
              <Chip key={s.value} name="skill_types" value={s.value} label={s.label} defaultChecked={student.skill_types.includes(s.value)} />
            ))}
            {otherSkills.map((v) => (
              <Chip key={v} name="skill_types" value={v} label={professionLabel(v)} defaultChecked />
            ))}
          </Group>
          <Group label="Topics you care about" hint="Optional.">
            <div className="w-full">
              <InterestsField initial={student.interests ?? []} disabled={readOnly} onChange={change} />
            </div>
          </Group>
        </fieldset>
      </Card>

      {/* ---------- Projects ---------- */}
      <Card
        title="Projects"
        hint="Add 3 to 6."
        index={3}
        action={
          !readOnly && projects.length < 6 ? (
            <Button type="button" variant="outline" size="sm" onClick={addProject}>
              <Plus /> Add
            </Button>
          ) : null
        }
      >
        {projects.length === 0 ? (
          <Empty onClick={addProject} readOnly={readOnly}>
            Add your first project
          </Empty>
        ) : (
          <ul className="flex flex-col">
            {projects.map((p) => {
              const open = editing === `project-${p.key}`;
              return (
                <li key={p.key} className="border-t border-border py-4 first:border-t-0 first:pt-0 last:pb-0">
                  {open ? (
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-col gap-2">
                        <span className="text-sm font-medium">Picture (also sets the kind of project)</span>
                        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Project picture">
                          {PROJECT_ICONS.map((ic) => (
                            <button
                              key={ic.skill}
                              type="button"
                              role="radio"
                              aria-checked={p.skill === ic.skill}
                              onClick={() => updateProject(p.key, { skill: ic.skill })}
                              className={cn("flex flex-col items-center gap-1 rounded-xl p-1.5 text-[11px] font-semibold text-muted-foreground ring-2 ring-transparent", p.skill === ic.skill && "text-foreground ring-foreground")}
                            >
                              <ProjectIcon skill={ic.skill} className="size-11" />
                              {ic.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <Field label="Project name" htmlFor={`t-${p.key}`}>
                        <Input id={`t-${p.key}`} value={p.title} onChange={(e) => updateProject(p.key, { title: e.target.value })} placeholder="e.g. Website for Sharma Sweets" autoFocus />
                      </Field>
                      <Field label="What you made, and what happened" htmlFor={`d-${p.key}`}>
                        <Textarea id={`d-${p.key}`} value={p.text} onChange={(e) => updateProject(p.key, { text: e.target.value })} className="min-h-24" placeholder="e.g. Rebuilt their menu site in Next.js. It now opens in 2 seconds on a phone and takes WhatsApp orders." />
                      </Field>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Live link (Vercel, Netlify, any site)" htmlFor={`l-${p.key}`}>
                          <Input id={`l-${p.key}`} type="url" autoCapitalize="off" autoComplete="url" value={p.link} onChange={(e) => updateProject(p.key, { link: e.target.value })} placeholder="https://…" />
                        </Field>
                        <Field label="GitHub link" htmlFor={`g-${p.key}`}>
                          <Input id={`g-${p.key}`} type="url" autoCapitalize="off" autoComplete="off" value={p.github} onChange={(e) => updateProject(p.key, { github: e.target.value })} placeholder="https://github.com/…" />
                        </Field>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setProjects(projects.filter((x) => x.key !== p.key));
                            setEditing(null);
                            change();
                          }}
                          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" /> Remove project
                        </button>
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>
                          Done
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-4">
                      <ProjectIcon skill={p.skill} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[16px] font-bold leading-snug">{p.title || "Untitled project"}</p>
                        {p.text && <p className="mt-1 text-[14px] leading-relaxed whitespace-pre-line text-muted-foreground">{p.text}</p>}
                        {(p.link || p.github) && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {p.link && <LinkPill href={p.link} icon={<ExternalLink className="size-3.5" />} label="Live site" />}
                            {p.github && <LinkPill href={p.github} icon={<GitBranch className="size-3.5" />} label="GitHub" />}
                          </div>
                        )}
                      </div>
                      {!readOnly && (
                        <button type="button" onClick={() => edit(`project-${p.key}`)} aria-label={`Edit ${p.title || "project"}`} className="press rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
                          <Pencil className="size-4" />
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* ---------- Save bar ---------- */}
      {!readOnly && (dirty || state) && (
        <div className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-40 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-[0_12px_30px_-12px_rgb(0_0_0/0.35)] md:bottom-6">
          <p className={cn("min-w-0 text-sm", state && !state.ok ? "text-destructive" : "text-muted-foreground")}>
            {pending ? "Saving…" : dirty ? "You have changes that aren't saved." : state?.message}
          </p>
          {dirty && (
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          )}
        </div>
      )}
    </form>
  );
}

// The round photo in the header. Tap the camera to pick a photo from your
// phone or computer; it goes to Supabase Storage (avatars/<your id>/…).
function PhotoPicker({ photo, name, readOnly, onUploaded }: { photo: string; name: string; readOnly: boolean; onUploaded: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setError(null);
    if (file.size > 5 * 1024 * 1024) return setError("That photo is over 5 MB. Pick a smaller one.");
    setBusy(true);
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("Sign in to add a photo.");
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${data.user.id}/photo-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      onUploaded(supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The photo didn't upload. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <div className="size-16 overflow-hidden rounded-[20px] bg-card ring-1 ring-border sm:size-32 sm:rounded-[30px]">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={name ? `Photo of ${name}` : "Your photo"} className="size-full object-cover" />
        ) : (
          <Avatar name={name || "?"} className="size-full rounded-none bg-foreground text-3xl font-extrabold text-background sm:text-5xl" />
        )}
      </div>
      {!readOnly && (
        <>
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            aria-label="Change your photo"
            className="press absolute -right-1.5 -bottom-1.5 flex size-7 items-center sm:size-9 justify-center rounded-full border-2 border-card bg-primary text-primary-foreground"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
          </button>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
        </>
      )}
      {error && <p className="absolute top-full left-0 mt-1 w-64 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function Card({
  title,
  hint,
  index,
  onEdit,
  editing,
  action,
  children,
}: {
  title: string;
  hint?: string;
  index: number;
  onEdit?: () => void;
  editing?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="settle rounded-card border border-border bg-card p-5 sm:px-7" style={{ "--i": index } as React.CSSProperties}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[19px] font-extrabold tracking-tight">{title}</h2>
          {hint && <p className="mt-0.5 text-[13px] text-muted-foreground">{hint}</p>}
        </div>
        {action}
        {onEdit && (
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            <Pencil /> {editing ? "Done" : "Edit"}
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}

function Group({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold">{label}</span>
      {hint && <span className="-mt-1.5 text-xs text-muted-foreground">{hint}</span>}
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Field({ label, htmlFor, className, children }: { label: string; htmlFor: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function Chip({ label, ...props }: Omit<React.ComponentProps<"input">, "type"> & { label: string }) {
  return (
    <label className="cursor-pointer">
      <input type="checkbox" className="peer sr-only" {...props} />
      <span className="press inline-block rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-muted-foreground peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring/50">
        {label}
      </span>
    </label>
  );
}

function LinkPill({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="press inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-[13px] font-semibold hover:border-foreground/30">
      {icon} {label}
    </a>
  );
}

function Empty({ onClick, readOnly, children }: { onClick: () => void; readOnly: boolean; children: React.ReactNode }) {
  return readOnly ? (
    <p className="text-sm text-muted-foreground">Nothing here yet.</p>
  ) : (
    <button type="button" onClick={onClick} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border py-6 text-sm font-semibold text-muted-foreground hover:border-foreground/30 hover:text-foreground">
      <Plus className="size-4" /> {children}
    </button>
  );
}

const GOAL_TAG: Record<string, string> = { freelance: "Open to freelance", internship: "Wants an internship", job: "Wants a job" };

// Pip says how you're doing, then the four numbers. Real counts from your
// own data (lib/data.ts getProfileStats); yellow only on the numbers.
function Wins({ stats }: { stats: ProfileStats }) {
  const n = (v: number) => <Mark>{v}</Mark>;
  const parts: React.ReactNode[] = [];
  if (stats.landed) parts.push(<>landed {n(stats.landed)} {stats.landed === 1 ? "internship or job" : "internships and jobs"}{stats.applied ? <> from {n(stats.applied)} applications</> : null}</>);
  else if (stats.applied) parts.push(<>applied to {n(stats.applied)} {stats.applied === 1 ? "opening" : "openings"}</>);
  if (stats.joined) parts.push(<>joined {n(stats.joined)} {stats.joined === 1 ? "hackathon" : "hackathons"}</>);
  if (stats.emailed) parts.push(<>emailed {n(stats.emailed)} {stats.emailed === 1 ? "business" : "businesses"}{stats.replied ? <> ({n(stats.replied)} replied)</> : null}</>);
  const tiles = [
    { v: stats.landed, label: "Internships and jobs landed" },
    { v: stats.applied, label: "Applied to" },
    { v: stats.joined, label: "Hackathons joined" },
    { v: stats.emailed, label: stats.replied ? `Businesses emailed · ${stats.replied} replied` : "Businesses emailed" },
  ];
  return (
    <>
      <div className="settle mt-5 flex items-center gap-3 rounded-2xl bg-muted/60 p-3.5 sm:mt-6 sm:gap-4 sm:p-5" style={{ "--i": 4 } as React.CSSProperties}>
        <div className="shrink-0">
          <PipFigure mood={parts.length ? "happy" : "wave"} size={44} />
        </div>
        <p className="text-[14px] leading-relaxed sm:text-[15px]">
          {parts.length ? (
            <>
              So far you&apos;ve{" "}
              {parts.map((p, i) => (
                <span key={i}>
                  {i > 0 && (i === parts.length - 1 ? " and " : ", ")}
                  {p}
                </span>
              ))}
              . Nice work.
            </>
          ) : (
            "Your wins show up here."
          )}
        </p>
      </div>
      <ol className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-4">
        {tiles.map((t, i) => (
          <li key={t.label} className="settle bg-card px-3.5 py-3.5 sm:px-4 sm:py-4" style={{ "--i": 5 + i } as React.CSSProperties}>
            <p className="text-[24px] leading-none font-extrabold tabular-nums sm:text-[30px]">{t.v ? <Mark>{t.v}</Mark> : <span className="text-muted-foreground/50">0</span>}</p>
            <p className="mt-1.5 text-[12px] leading-snug text-muted-foreground sm:mt-2 sm:text-[13px]">{t.label}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
