"use client";

import { coverForTour } from "@/lib/tour-cover";
import { PipWelcome } from "@/components/pip/pip-welcome";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Compass, ShieldCheck, Store } from "lucide-react";
import type { PortfolioItem, Student } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo, LogoIntro } from "@/components/logo";
import { VoiceButton } from "@/components/voice-button";
import { cn } from "@/lib/utils";
import { bioIdeas, goalList } from "@/lib/profile-options";
import { BioPicker, CityPicker, GoalPicker, InterestPicker, ProfessionPicker, WorkList, YearPicker, withScheme, type Work } from "./pickers";

// Setup, right after the first sign-in:
// 1. the logo splash, 2. a short intro to what the app does, 3. one question
// per screen. The first three (name, what you do, what you're looking for)
// are needed; the rest have "Skip for now". "Next" lights up once something
// is picked or typed. The answers fill the Profile (same save action),
// then Pip shows the student around (/tour).
export function OnboardingFlow({ student, portfolio }: { student: Student; portfolio: PortfolioItem[] }) {
  const router = useRouter();
  const [phase, setPhase] = useState<"splash" | "intro" | "steps">("splash");
  const [step, setStep] = useState(0);
  // Which way the screens slide: forward from the right, back from the left.
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const [error, setError] = useState("");
  const [hello, setHello] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, startSaving] = useTransition();

  const [name, setName] = useState(student.name);
  const [professions, setProfessions] = useState<string[]>(student.skill_types ?? []);
  const [goals, setGoals] = useState<string[]>(goalList(student.goal));
  const [city, setCity] = useState(student.city ?? "");
  const [year, setYear] = useState(student.year_or_grad ?? "");
  const [interests, setInterests] = useState<string[]>(student.interests ?? []);
  const [bio, setBio] = useState(student.bio ?? "");
  const [work, setWork] = useState<Work[]>(portfolio.map((p, i) => ({ key: i, title: p.title, one_line: p.one_line ?? "", link: p.link ?? "", skill_tag: p.skill_tag ?? "web", typed: !p.link })));

  // The splash plays once, then the intro.
  useEffect(() => {
    if (phase !== "splash") return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setPhase("intro"), still ? 700 : 1900);
    return () => clearTimeout(t);
  }, [phase]);

  const steps = [
    {
      title: "What should we call you?",
      hint: "Businesses see this on the page the agent makes for them.",
      required: true,
      filled: name.trim().length > 0,
      body: <Input autoFocus autoComplete="name" autoCapitalize="words" enterKeyHint="next" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" aria-label="Your name" className="h-13 text-lg" />,
    },
    {
      title: "What do you do?",
      hint: "Pick all that fit, then the kinds under each.",
      required: true,
      filled: professions.length > 0,
      body: <ProfessionPicker value={professions} onChange={setProfessions} />,
    },
    {
      title: "What are you looking for?",
      hint: "Pick all that fit.",
      required: true,
      filled: goals.length > 0,
      body: <GoalPicker value={goals} onChange={setGoals} />,
    },
    {
      title: "Where are you based?",
      hint: "Local businesses trust someone from their own city.",
      filled: city.trim().length > 0,
      body: <CityPicker value={city} onChange={setCity} />,
    },
    {
      title: "Where are you in your studies?",
      hint: "Some internships and hackathons are only for certain years.",
      filled: year.length > 0,
      body: <YearPicker value={year} onChange={setYear} />,
    },
    {
      title: "What are you into?",
      hint: "Topics you care about.",
      filled: interests.length > 0,
      body: <InterestPicker value={interests} onChange={setInterests} />,
    },
    {
      title: "Describe yourself in one line",
      hint: "Businesses read this first.",
      filled: bio.trim().length > 0,
      body: (
        <BioPicker
          value={bio}
          onChange={setBio}
          suggestions={bioIdeas({ professions, year, city, goals, interests })}
          voice={<VoiceButton onText={(t) => setBio((b) => (b.trim() ? `${b.trim()} ${t}` : t).slice(0, 160))} />}
        />
      ),
    },
    {
      title: "Show your best work",
      hint: "Paste links to things you made.",
      filled: work.some((w) => w.title.trim()),
      body: <WorkList items={work} onChange={setWork} />,
    },
  ];

  const current = steps[step];
  const last = step === steps.length - 1;

  function go(to: number) {
    setDir(to > step ? "fwd" : "back");
    setError("");
    setStep(to);
    window.scrollTo({ top: 0 });
  }

  function next() {
    if (!last) return go(step + 1);
    finish();
  }

  function finish() {
    // The one thing the profile needs is a name: it's on every company page.
    if (!name.trim()) {
      go(0);
      setError("Add your name before you finish, so businesses know who's writing.");
      return;
    }
    const form = new FormData();
    form.set("name", name.trim());
    form.set("city", city.trim());
    form.set("year_or_grad", year);
    goals.forEach((g) => form.append("goal", g));
    interests.forEach((v) => form.append("interest", v));
    form.set("bio", bio.trim());
    if (student.photo_url) form.set("photo_url", student.photo_url);
    professions.forEach((s) => form.append("skill_types", s));
    work
      .filter((w) => w.title.trim())
      .forEach((w) => {
        form.append("item_title", w.title.trim());
        form.append("item_skill", w.skill_tag);
        form.append("item_line", w.one_line.trim());
        form.append("item_link", w.link.trim() ? withScheme(w.link) : "");
        form.append("item_image", "");
      });
    // Pip says hi right away, on its black screen right here (no screen
    // change first, so nothing can flash before it), while the profile saves
    // underneath. Pip's loading bar fills, and the question waits for it.
    setSaved(false);
    setHello(true);
    router.prefetch("/home");
    startSaving(async () => {
      const r = await saveSetup(form);
      if (r?.ok) setSaved(true);
      else {
        setHello(false);
        setError(r?.message ?? "Something went wrong. Try again.");
      }
    });
  }

  // Pip's hello after setup. Either answer keeps the screen black while Home
  // opens underneath: the tour (on pictures of the real screens) or Home
  // itself then fades in.
  if (hello) {
    return (
      <PipWelcome
        saved={saved}
        onYes={() => {
          coverForTour();
          router.push("/home?tour=go");
        }}
        onNo={() => {
          coverForTour();
          router.push("/home?tour=done");
        }}
      />
    );
  }

  if (phase === "splash") {
    return (
      <button type="button" aria-label="Start" onClick={() => setPhase("intro")} className="fixed inset-0 z-50 flex items-center justify-center bg-background">
        <LogoIntro size={112} />
      </button>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] md:my-10 md:min-h-[680px] md:max-w-2xl md:flex-none md:rounded-card md:border md:border-border md:bg-card md:px-10 md:pt-8">
      {phase === "intro" ? (
        <Intro firstName={name.split(" ")[0]} onStart={() => setPhase("steps")} />
      ) : (
        <>
          <div className="flex h-12 items-center gap-3">
            <button
              type="button"
              onClick={() => (step === 0 ? setPhase("intro") : go(step - 1))}
              aria-label="Back"
              className="press -ml-2 flex size-10 items-center justify-center rounded-full hover:bg-accent"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div className="flex flex-1 gap-1.5">
              {steps.map((_, i) => (
                <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                  <div className={cn("h-full origin-left rounded-full bg-primary transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]", i <= step ? "scale-x-100" : "scale-x-0")} />
                </div>
              ))}
            </div>
            <span className="w-10 text-right text-xs font-semibold text-muted-foreground tabular-nums">
              {step + 1}/{steps.length}
            </span>
          </div>

          <form
            key={step}
            onSubmit={(e) => {
              e.preventDefault();
              if (current.filled) next();
            }}
            className={cn("flex flex-1 flex-col", dir === "fwd" ? "pp-step-fwd" : "pp-step-back")}
          >
            <h1 className="mt-7 text-[28px] font-extrabold leading-tight tracking-[-0.025em]">{current.title}</h1>
            <p className="mt-1.5 text-[15px] text-muted-foreground">{current.hint}</p>
            <div className="mt-6">{current.body}</div>
            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

            <div className="sticky bottom-0 -mx-5 mt-auto flex gap-3 bg-gradient-to-t from-background from-70% to-transparent px-5 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:-mx-10 md:from-card md:px-10 md:pb-8">
              {!("required" in current && current.required) && (
                <Button type="button" variant="ghost" size="lg" disabled={saving} onClick={next} className="flex-1 rounded-full">
                  {last ? "Skip and finish" : "Skip for now"}
                </Button>
              )}
              <Button type="submit" size="lg" disabled={!current.filled || saving} className="flex-[1.4] rounded-full">
                {saving ? "Saving…" : last ? "Finish" : "Next"}
              </Button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

// What the app does, in three lines, before the questions.
function Intro({ firstName, onStart }: { firstName: string; onStart: () => void }) {
  const points = [
    { icon: Compass, title: "Opportunities", text: "Internships, jobs and hackathons, ranked by how well they fit you." },
    { icon: Store, title: "Clients", text: "Local businesses whose websites have a problem you can fix, each with a draft email." },
    { icon: ShieldCheck, title: "You approve every email", text: "You read each draft and send it yourself." },
  ];
  return (
    <div className="pp-step-fwd flex flex-1 flex-col">
      <div className="flex h-12 items-center">
        <Logo />
      </div>
      <h1 className="mt-7 text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] lg:text-[34px]">
        {firstName ? `Hi ${firstName}! ` : "Hi! "}Here&apos;s how Pipline finds you work.
      </h1>
      <ol className="mt-7 flex flex-col gap-3">
        {points.map((p, i) => (
          <li key={p.title} style={{ "--i": i + 2 } as React.CSSProperties} className="settle flex gap-4 rounded-card border border-border bg-card p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted">
              <p.icon className="size-5" />
            </span>
            <span>
              <span className="block text-[16px] font-bold">{p.title}</span>
              <span className="mt-0.5 block text-[15px] leading-snug text-muted-foreground">{p.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-5 text-[15px] text-muted-foreground">Next, 8 quick questions so the agent knows you. The first three are needed; you can skip the rest. After that, Pip shows you around each screen.</p>
      <div className="sticky bottom-0 -mx-5 mt-auto bg-gradient-to-t from-background from-70% to-transparent px-5 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:-mx-10 md:from-card md:px-10 md:pb-8">
        <Button type="button" size="lg" onClick={onStart} className="w-full rounded-full">
          Let&apos;s set you up
        </Button>
      </div>
    </div>
  );
}

// Saves the answers, trying again quietly up to 3 times: a first save right
// after Google sign-in can meet a server that is still waking up, or a
// sign-in that hasn't settled yet. Only the last failure is shown.
async function saveSetup(form: FormData): Promise<{ ok: boolean; message?: string }> {
  let last: { ok: boolean; message?: string } = { ok: false, message: "Couldn't save. Check your internet and try again." };
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 700 * attempt));
    try {
      const res = await fetch("/api/onboarding/save", { method: "POST", body: form });
      const r = (await res.json().catch(() => null)) as { ok: boolean; message?: string; retry?: boolean } | null;
      if (r?.ok) return r;
      if (r) last = r;
      // A real answer (like a missing name) won't change on a retry.
      if (r && /add your name/i.test(r.message ?? "")) return r;
    } catch {
      // No answer at all (network, server waking up): try again.
    }
  }
  return last;
}
