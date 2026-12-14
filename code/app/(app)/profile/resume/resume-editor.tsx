"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2, Plus, Trash2, X } from "lucide-react";
import type { Resume, SkillLevel } from "@/lib/resume";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AtsPanel, SaveStatus, SavedToast, useResumeSaver } from "./resume-parts";
import { saveName } from "../actions";

const LEVELS: { value: SkillLevel; label: string }[] = [
  { value: "top", label: "Top" },
  { value: "good", label: "Good" },
  { value: "learning", label: "Learning" },
];

// Profile > Resume > Edit: the whole resume, edited right on the page and
// laid out like the real document (top of the page, then skills,
// experience, projects, education, achievements). Every change saves on its
// own a moment later. Done saves anything left and goes back to the resume.
// Every part is a visible text box (a faint dashed line under each one):
// your name, headline, contact details and links, summary, skill names,
// jobs, projects, schools and achievements.
export function ResumeEditor({ initial, name, signedIn }: { initial: Resume; name: string; signedIn: boolean }) {
  const router = useRouter();
  const { r, status, error, toast, saveNow, change, set, flush, latest } = useResumeSaver(initial, signedIn);
  const [leaving, setLeaving] = useState(false);
  const [who, setWho] = useState(name);
  const [nameNote, setNameNote] = useState<string | null>(null);
  const keepName = async () => {
    if (!signedIn || who.trim() === name.trim()) return;
    const res = await saveName(who);
    setNameNote(res.ok ? null : res.message);
    if (res.ok) router.refresh();
  };

  const moveSkill = (i: number, d: -1 | 1) =>
    change((p) => {
      const j = i + d;
      if (j < 0 || j >= p.skills.length) return p;
      const next = [...p.skills];
      [next[i], next[j]] = [next[j], next[i]];
      return { ...p, skills: next };
    });

  const done = async () => {
    setLeaving(true);
    const res = await flush();
    if (res && !res.ok) return setLeaving(false); // the bar says what went wrong
    router.push("/profile/resume");
    router.refresh();
  };
  const doneButton = (
    <Button onClick={done} disabled={leaving}>
      {leaving ? <Loader2 className="animate-spin" /> : <Check />}
      {leaving ? "Saving…" : "Done"}
    </Button>
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <SaveStatus status={status} error={error} signedIn={signedIn} idle="Tap any line to change it. Changes save on their own." onRetry={() => void saveNow(latest.current)} />
          <div className="ml-auto">{doneButton}</div>
        </div>

        {/* The resume, edited in place. */}
        <article className="resume-paper rounded-xl bg-white px-5 py-7 text-[13.5px] leading-snug text-[#111] shadow-card sm:px-10 sm:py-10">
          <header>
            <input
              value={who}
              onChange={(e) => setWho(e.target.value)}
              onBlur={() => void keepName()}
              placeholder="Your name"
              aria-label="Your name"
              autoComplete="name"
              enterKeyHint="next"
              className={cn(fieldCls, "block w-full px-0.5 text-[26px] font-bold leading-tight")}
            />
            {nameNote && <p className="text-[12px] text-red-600">{nameNote}</p>}
            <Grow value={r.headline} onChange={(v) => set("headline", v)} placeholder="Headline, like Frontend developer and UI designer" className="text-[15px]" label="Headline" />
            <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[12.5px] text-black/75">
              <Inline value={r.email} onChange={(v) => set("email", v)} placeholder="you@example.com" label="Email" type="email" />
              <Sep />
              <Inline value={r.phone} onChange={(v) => set("phone", v)} placeholder="+91 phone" label="Phone" type="tel" />
              <Sep />
              <Inline value={r.location} onChange={(v) => set("location", v)} placeholder="City, India" label="Location" />
              {r.links.map((l, i) => (
                <span key={i} className="group/l inline-flex items-center">
                  <Sep />
                  <Inline value={l} onChange={(v) => set("links", r.links.map((x, j) => (j === i ? v : x)))} placeholder="https://github.com/you" label={`Link ${i + 1}`} />
                  <RemoveBtn label="Remove link" onClick={() => set("links", r.links.filter((_, j) => j !== i))} className="opacity-0 group-hover/l:opacity-100 focus:opacity-100" />
                </span>
              ))}
              {r.links.length < 4 && <AddBtn onClick={() => set("links", [...r.links, ""])}>Link</AddBtn>}
            </div>
          </header>

          <Section title="Summary" hint="2–3 lines: what you build, with what, and the role you want.">
            <Grow value={r.summary} onChange={(v) => set("summary", v)} placeholder="Frontend developer who builds fast, accessible websites with React and Figma. Looking for a frontend internship." label="Summary" />
          </Section>

          <Section title="Skills" hint="Most important first. Opportunities are matched to this order. Tap Top, Good or Learning to change it.">
            <ol className="flex flex-wrap gap-1.5">
              {r.skills.map((s, i) => (
                <li key={i} className="group/s inline-flex items-center gap-1 rounded-full border border-black/12 bg-white py-0.5 pr-1 pl-2.5">
                  <span className="text-[11px] font-bold tabular-nums text-black/40">{i + 1}</span>
                  <input
                    value={s.name}
                    onChange={(e) => set("skills", r.skills.map((k, j) => (j === i ? { ...k, name: e.target.value } : k)))}
                    onBlur={() => !s.name.trim() && set("skills", r.skills.filter((_, j) => j !== i))}
                    aria-label={`Skill ${i + 1}`}
                    size={Math.max(3, s.name.length + 1)}
                    className="min-w-0 rounded-[4px] bg-transparent px-0.5 text-[13px] font-semibold outline-none [field-sizing:content] hover:bg-black/[0.04] focus:bg-[#0a5cff]/[0.06] focus:ring-1 focus:ring-[#0a5cff]/40"
                  />
                  <button
                    type="button"
                    title="Tap to change"
                    aria-label={`How good you are at ${s.name}: ${LEVELS.find((l) => l.value === s.level)?.label}. Tap to change.`}
                    onClick={() => change((p) => ({ ...p, skills: p.skills.map((k, j) => (j === i ? { ...k, level: LEVELS[(LEVELS.findIndex((l) => l.value === k.level) + 1) % LEVELS.length].value } : k)) }))}
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                      s.level === "top" && "bg-[#ffd84a] text-black",
                      s.level === "good" && "bg-black/[0.06] text-black/70",
                      s.level === "learning" && "border border-dashed border-black/25 text-black/50",
                    )}
                  >
                    {LEVELS.find((l) => l.value === s.level)?.label}
                  </button>
                  <span className="flex items-center">
                    <ChipBtn label={`Move ${s.name} earlier`} onClick={() => moveSkill(i, -1)} disabled={i === 0}>
                      <ArrowLeft />
                    </ChipBtn>
                    <ChipBtn label={`Move ${s.name} later`} onClick={() => moveSkill(i, 1)} disabled={i === r.skills.length - 1}>
                      <ArrowRight />
                    </ChipBtn>
                    <ChipBtn label={`Remove ${s.name}`} onClick={() => set("skills", r.skills.filter((_, j) => j !== i))}>
                      <X />
                    </ChipBtn>
                  </span>
                </li>
              ))}
              {r.skills.length < 20 && (
                <li>
                  <NewSkill onAdd={(n) => !r.skills.some((s) => s.name.toLowerCase() === n.toLowerCase()) && set("skills", [...r.skills, { name: n, level: "good" }])} />
                </li>
              )}
            </ol>
            <div className="mt-3 rounded-lg bg-black/[0.035] px-3 py-2">
              <p className="text-[11px] font-semibold text-black/50">Roles you want next · not printed, used for matching</p>
              <Grow
                value={r.wants.join(", ")}
                onChange={(v) => set("wants", v.split(",").map((w) => w.trimStart()).slice(0, 4))}
                onBlur={() => set("wants", r.wants.map((w) => w.trim()).filter(Boolean))}
                placeholder="Frontend intern, UI/UX intern"
                label="Roles you want next"
              />
            </div>
          </Section>

          <Section title="Experience" hint="Jobs, internships and freelance work.">
            {r.experience.map((e, i) => (
              <Item key={i} onRemove={() => set("experience", r.experience.filter((_, j) => j !== i))} label="job">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <Inline value={e.role} onChange={(v) => set("experience", r.experience.map((x, j) => (j === i ? { ...x, role: v } : x)))} placeholder="Role" label="Role" className="font-bold" />
                  <span className="-ml-2 font-bold">,</span>
                  <Inline value={e.org} onChange={(v) => set("experience", r.experience.map((x, j) => (j === i ? { ...x, org: v } : x)))} placeholder="Company" label="Company" className="font-bold" />
                  <Inline value={e.dates} onChange={(v) => set("experience", r.experience.map((x, j) => (j === i ? { ...x, dates: v } : x)))} placeholder="Jun 2025 – Aug 2025" label="Dates" className="ml-auto text-right" />
                </div>
                <Points value={e.points} max={4} onChange={(p) => set("experience", r.experience.map((x, j) => (j === i ? { ...x, points: p } : x)))} />
              </Item>
            ))}
            {r.experience.length < 5 && <AddBtn onClick={() => set("experience", [...r.experience, { role: "", org: "", dates: "", points: [""] }])}>Add a job</AddBtn>}
          </Section>

          <Section title="Projects" hint="What you built. Say the tools, and a real number if you have one.">
            {r.projects.map((p, i) => (
              <Item key={i} onRemove={() => set("projects", r.projects.filter((_, j) => j !== i))} label="project">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <Inline value={p.name} onChange={(v) => set("projects", r.projects.map((x, j) => (j === i ? { ...x, name: v } : x)))} placeholder="Project name" label="Project name" className="font-bold" />
                  <Inline value={p.link} onChange={(v) => set("projects", r.projects.map((x, j) => (j === i ? { ...x, link: v } : x)))} placeholder="link (optional)" label="Link" className="text-black/65" />
                </div>
                <Points value={p.points} max={3} onChange={(v) => set("projects", r.projects.map((x, j) => (j === i ? { ...x, points: v } : x)))} />
              </Item>
            ))}
            {r.projects.length < 5 && <AddBtn onClick={() => set("projects", [...r.projects, { name: "", link: "", points: [""] }])}>Add a project</AddBtn>}
          </Section>

          <Section title="Education">
            {r.education.map((e, i) => (
              <Item key={i} onRemove={() => set("education", r.education.filter((_, j) => j !== i))} label="school">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <Inline value={e.school} onChange={(v) => set("education", r.education.map((x, j) => (j === i ? { ...x, school: v } : x)))} placeholder="College or school" label="College" className="font-bold" />
                  <Inline value={e.dates} onChange={(v) => set("education", r.education.map((x, j) => (j === i ? { ...x, dates: v } : x)))} placeholder="2024 – 2028" label="Years" className="ml-auto text-right" />
                </div>
                <div className="flex flex-wrap items-baseline gap-x-1">
                  <Inline value={e.degree} onChange={(v) => set("education", r.education.map((x, j) => (j === i ? { ...x, degree: v } : x)))} placeholder="B.Tech, Computer Science" label="Degree" />
                  <Inline value={e.detail} onChange={(v) => set("education", r.education.map((x, j) => (j === i ? { ...x, detail: v } : x)))} placeholder="CGPA or coursework (optional)" label="Detail" className="text-black/65" />
                </div>
              </Item>
            ))}
            {r.education.length < 3 && <AddBtn onClick={() => set("education", [...r.education, { school: "", degree: "", dates: "", detail: "" }])}>Add a school</AddBtn>}
          </Section>

          <Section title="Achievements" hint="Hackathons, awards, certificates.">
            <Points value={r.achievements} max={5} onChange={(v) => set("achievements", v)} placeholder="Won … at … hackathon" />
          </Section>
        </article>

        <div className="flex justify-end">{doneButton}</div>
      </div>

      <AtsPanel r={r} name={name} signedIn={signedIn} />
      <SavedToast toast={toast} />
    </div>
  );
}

// A heading on the page, with a grey hint beside it that only shows on screen.
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 border-b border-black pb-1">
        <h3 className="text-[13px] font-bold tracking-wide uppercase">{title}</h3>
        {hint && <span className="text-[11px] text-black/45">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

// One job, project or school, with a remove button that shows on hover.
function Item({ children, onRemove, label }: { children: React.ReactNode; onRemove: () => void; label: string }) {
  return (
    <div className="group/i relative mb-3 last:mb-1">
      {children}
      <RemoveBtn label={`Remove this ${label}`} onClick={onRemove} className="absolute top-0 -right-4 opacity-0 group-hover/i:opacity-100 focus:opacity-100 sm:-right-7" />
    </div>
  );
}

// Every field shows a faint dashed line under it, so it's clear you can type there.
const fieldCls =
  "rounded-[4px] border-b border-dashed border-black/20 bg-transparent outline-none placeholder:text-black/35 hover:border-black/40 hover:bg-black/[0.04] focus:border-transparent focus:bg-[#0a5cff]/[0.06] focus:ring-1 focus:ring-[#0a5cff]/40";

// A one-line field that's only as wide as its text, so it reads like the document.
// Phones: the keyboard and autofill know what each field is.
const AUTO: Record<string, string> = { Email: "email", Phone: "tel", Location: "address-level2" };
function Inline({ value, onChange, placeholder, label, className, type = "text" }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string; type?: string }) {
  return <input type={type} inputMode={label === "Link" ? "url" : undefined} autoComplete={AUTO[label] ?? "off"} enterKeyHint="next" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} size={Math.max(4, (value || placeholder).length + 1)} className={cn(fieldCls, "max-w-full min-w-0 px-0.5 [field-sizing:content]", className)} />;
}

// A text box that grows with what you type, with no border, like text on the page.
function Grow({ value, onChange, onBlur, placeholder, label, className, onKeyDown, inputRef }: { value: string; onChange: (v: string) => void; onBlur?: () => void; placeholder?: string; label: string; className?: string; onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void; inputRef?: (el: HTMLTextAreaElement | null) => void }) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={(el) => {
        ref.current = el;
        inputRef?.(el);
      }}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      aria-label={label}
      className={cn(fieldCls, "block w-full resize-none overflow-hidden px-0.5", className)}
    />
  );
}

// Bullet points: Enter starts a new point, Backspace on an empty one removes it.
function Points({ value, onChange, max, placeholder = "Built … with …, cut … from … to …" }: { value: string[]; onChange: (v: string[]) => void; max: number; placeholder?: string }) {
  const refs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const list = value.length ? value : [""];
  const focus = (i: number) => requestAnimationFrame(() => refs.current[i]?.focus());
  return (
    <ul className="mt-0.5 list-disc pl-5">
      {list.map((p, i) => (
        <li key={i} className="pl-0.5">
          <Grow
            inputRef={(el) => {
              refs.current[i] = el;
            }}
            value={p}
            onChange={(v) => onChange(list.map((x, j) => (j === i ? v.replace(/\n/g, " ") : x)))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (list.length >= max) return;
                onChange([...list.slice(0, i + 1), "", ...list.slice(i + 1)]);
                focus(i + 1);
              } else if (e.key === "Backspace" && !p && list.length > 1) {
                e.preventDefault();
                onChange(list.filter((_, j) => j !== i));
                focus(Math.max(0, i - 1));
              }
            }}
            placeholder={i === 0 ? placeholder : "Another point"}
            label={`Point ${i + 1}`}
          />
        </li>
      ))}
    </ul>
  );
}

function NewSkill({ onAdd }: { onAdd: (name: string) => void }) {
  const [v, setV] = useState("");
  const add = () => {
    if (v.trim()) onAdd(v.trim());
    setV("");
  };
  return (
    <input
      value={v}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === ",") {
          e.preventDefault();
          add();
        }
      }}
      onBlur={add}
      placeholder="+ Add a skill"
      aria-label="Add a skill"
      size={14}
      className="h-[30px] rounded-full border border-dashed border-black/25 bg-transparent px-3 text-[13px] outline-none placeholder:text-black/45 focus:border-[#0a5cff]/60"
    />
  );
}

function AddBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold text-black/50 hover:bg-black/[0.05] hover:text-black">
      <Plus className="size-3.5" /> {children}
    </button>
  );
}

function RemoveBtn({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={cn("flex size-6 items-center justify-center rounded-md text-black/40 transition-opacity hover:bg-red-50 hover:text-red-600", className)}>
      <Trash2 className="size-3.5" />
    </button>
  );
}

function ChipBtn({ label, children, ...props }: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className="flex size-5 items-center justify-center rounded-full text-black/40 hover:bg-black/[0.07] hover:text-black disabled:opacity-25 [&_svg]:size-3" {...props}>
      {children}
    </button>
  );
}

const Sep = () => <span className="text-black/30">|</span>;
