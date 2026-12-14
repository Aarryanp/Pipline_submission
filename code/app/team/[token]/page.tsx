import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowUpRight, Check } from "lucide-react";
import { getTeamView } from "@/lib/joined";
import { ME, memberName, progress } from "@/lib/brief2proof";
import { KIND_LABEL } from "@/lib/opportunity-format";
import { DotField } from "@/components/dot-field";
import { Logo } from "@/components/logo";
import { OrgLogo } from "@/components/opportunity/org-logo";
import { KIND_WORD, ProofRing, VerdictBadge, dayText } from "@/components/joined/bits";
import { cn } from "@/lib/utils";

// The team page: a teammate opens the private link the student copied on
// Joined and sees the same dashboard, read-only, without signing in.
// Unlisted: search engines are told not to show it.
export const metadata: Metadata = {
  title: "Team dashboard · Pipline",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function TeamPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <div className="relative flex min-h-dvh flex-1 flex-col">
      <DotField />
      <Suspense fallback={<div className="flex-1" />}>
        <Dashboard params={params} />
      </Suspense>
    </div>
  );
}

async function Dashboard({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const view = await getTeamView(token);
  if (!view) notFound();
  const { data: o, kit } = view;
  const p = progress(kit);
  const results = new Map((kit.check?.results ?? []).map((c) => [c.reqId, c]));
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const people = [{ id: ME, name: "Team lead", role: "" }, ...kit.members];

  return (
    <main className="relative mx-auto w-full max-w-5xl px-4 py-8 md:px-8 lg:py-12">
      <Link href="/welcome" className="mb-8 inline-flex transition-opacity hover:opacity-60">
        <Logo />
      </Link>
      {token === "example" && <p className="mb-4 text-[13px] text-muted-foreground">Example. A made-up hackathon and team.</p>}
      <header className="mb-8 flex flex-wrap items-start gap-4">
        <OrgLogo src={o.logo} name={o.org} className="size-14" />
        <div className="min-w-0 flex-1">
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary">{KIND_LABEL[o.kind]} · Team dashboard</span>
          <h1 className="mt-1.5 text-[28px] font-bold leading-tight tracking-tight">{o.title}</h1>
          <p className="text-sm text-muted-foreground">{o.org}</p>
          {kit.summary && <p className="mt-2 max-w-2xl text-[15px]">{kit.summary}</p>}
        </div>
        <a href={o.url} target="_blank" rel="noopener noreferrer" className="press inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-semibold shadow-sm">
          Open the listing <ArrowUpRight className="size-4" />
        </a>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(300px,5fr)]">
        <section>
          <h2 className="mb-3 text-sm font-bold">What the entry must have</h2>
          <ol className="flex flex-col gap-3">
            {kit.requirements.map((r) => {
              const res = results.get(r.id);
              const owner = memberName(kit, r.owner, "Team lead");
              return (
                <li key={r.id} className="flex items-start gap-3 rounded-card border border-border bg-card p-4">
                  <span className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border-2", r.done ? "border-ok bg-ok text-white" : "border-input")}>
                    {r.done && <Check className="size-4" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[15px] font-semibold leading-snug", r.done && "text-muted-foreground line-through decoration-1")}>{r.text}</span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <span className="rounded-full border border-border px-2 py-0.5">{KIND_WORD[r.kind]}</span>
                      {owner && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-foreground">{owner}</span>}
                      {res && <VerdictBadge verdict={res.verdict} />}
                    </span>
                    {res && res.verdict !== "shown" && <span className="mt-2 block text-sm text-muted-foreground">{res.note}</span>}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        <aside className="flex flex-col gap-6 self-start rounded-card border border-border bg-card p-6">
          <section className="flex items-center gap-4">
            <ProofRing done={p.done} total={p.total} size={72} />
            <div className="text-sm">
              <p className="font-bold">
                {p.done} of {p.total} done
              </p>
              {p.checked && (
                <p className="text-muted-foreground">
                  Last check: {p.shown} shown, {p.missing + p.conflicts} to fix
                </p>
              )}
            </div>
          </section>
          {kit.dates.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-bold">Dates</h2>
              <ol className="flex flex-col gap-1.5">
                {kit.dates.map((d) => (
                  <li key={d.label + d.date} className={cn("flex justify-between gap-3 rounded-xl bg-muted px-3 py-2 text-sm", d.date < today && "opacity-50")}>
                    <span className="font-semibold">{d.label}</span>
                    <span className="shrink-0 tabular-nums">{dayText(d.date)}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section>
            <h2 className="mb-2 text-sm font-bold">Team</h2>
            <ul className="flex flex-col gap-2">
              {people.map((m) => {
                const mine = kit.requirements.filter((r) => r.owner === m.id);
                return (
                  <li key={m.id} className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{m.name.charAt(0).toUpperCase()}</span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-semibold">{m.name}</span>
                      <span className="block text-xs text-muted-foreground">{[m.role, mine.length ? `${mine.filter((r) => r.done).length} of ${mine.length} done` : ""].filter(Boolean).join(" · ") || "Nothing given yet"}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
          <p className="text-xs text-muted-foreground">Made with Pipline. Requirements were read from the brief, and each one quotes it.</p>
        </aside>
      </div>
    </main>
  );
}
