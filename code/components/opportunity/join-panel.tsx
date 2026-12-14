"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { runJob, useJob } from "@/lib/bg-jobs";
import { useRouter } from "next/navigation";
import { ListChecks, LoaderCircle } from "lucide-react";
import type { Opportunity } from "@/lib/unstop";
import { joinOpportunity } from "@/app/(app)/joined/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Join (Brief2Proof): for hackathons and competitions. Joining marks it as
// applied, then Pipline reads the full brief and turns it into a
// checklist for the team, with a check of the entry before you submit.
export function JoinPanel({ o, signedIn, joinedId = null }: { o: Opportunity; signedIn: boolean; joinedId?: string | null }) {
  const router = useRouter();
  // Runs outside this screen (lib/bg-jobs.ts): browse anywhere while the
  // brief is read. Still here when it's done? It opens the checklist.
  // Somewhere else? Pip tells you, with a link to it.
  const key = `join:${o.id}`;
  const job = useJob<{ ok: boolean; id?: string; message?: string }>(key);
  const pending = job.running;
  const msg = job.error ?? (job.result && !job.result.ok ? (job.result.message ?? "Couldn't join right now.") : "");
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setStage(1), 1500);
    return () => clearTimeout(t);
  }, [pending]);
  // While joining, the panel says plainly what is happening (5 Dec: the
  // small "Joining…" in the button was easy to miss).
  if (pending)
    return (
      <section className="rounded-2xl border border-foreground/20 bg-card p-4" aria-live="polite">
        <h3 className="flex items-center gap-1.5 text-sm font-bold">
          <LoaderCircle className="size-4 animate-spin" /> Joining {o.title}
        </h3>
        <ol className="route mt-3">
          {["Saving it to Joined", "Opening your checklist", "Reading the full brief (about a minute)"].map((s, i) => (
            <li key={s} className={cn("stop text-sm font-semibold", i <= stage ? "is-live" : "opacity-50")}>
              <span className="dot" />
              {s}
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-muted-foreground">You can keep browsing. Pip will tell you when the brief is read.</p>
      </section>
    );
  // Already joined (8 Dec: it still offered Join): go to its checklist.
  if (joinedId)
    return (
      <section className="rounded-2xl border border-border p-4">
        <h3 className="flex items-center gap-1.5 text-sm font-bold">
          <ListChecks className="size-4" /> You joined this
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">Its checklist and your team are in Joined.</p>
        <Link href={`/joined/${joinedId}`} className={cn(buttonVariants(), "mt-3")}>
          <ListChecks /> Open your checklist
        </Link>
      </section>
    );
  return (
    <section className="rounded-2xl border border-border p-4">
      <h3 className="flex items-center gap-1.5 text-sm font-bold">
        <ListChecks className="size-4" /> Taking part?
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">Join it here and Pipline reads the full brief into a checklist for your team, then checks your entry against it before you submit.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {signedIn ? (
          <Button
            type="button"
            disabled={pending}
            onClick={() => {
              setStage(0);
              const here = location.pathname + location.search;
              void runJob(
                key,
                { label: `Joining ${o.title}…`, href: here, done: (r) => (r.ok && r.id ? { title: "You've joined", text: `${o.title} is in Joined, with its checklist.`, href: `/joined/${r.id}`, action: "Open it" } : null) },
                () => joinOpportunity(o),
              ).then((r) => {
                if (r?.ok && r.id && location.pathname + location.search === here) router.push(`/joined/${r.id}`);
              });
            }}
          >
            {pending ? <LoaderCircle className="animate-spin" /> : <ListChecks />} {pending ? "Joining…" : "Join and read the brief"}
          </Button>
        ) : (
          <Link href="/sign-in" className="press inline-flex h-11 items-center rounded-[14px] bg-primary px-5 text-[15px] font-semibold text-primary-foreground">
            Sign in to join
          </Link>
        )}
        <Link href="/joined/example" className="text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          See an example
        </Link>
      </div>
      {msg && <p className="mt-2 text-sm text-destructive">{msg}</p>}
    </section>
  );
}
