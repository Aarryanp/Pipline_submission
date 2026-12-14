"use client";

import { useState } from "react";
import { runJob, useJob } from "@/lib/bg-jobs";
import { ArrowUpRight, Loader2, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import type { CompanyCheck } from "@/lib/company-check";
import { checkCompanyAction } from "@/app/(app)/opportunities/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const VERDICT = {
  real: { icon: ShieldCheck, title: "Looks like a real company", tone: "bg-ok-soft text-ok-ink" },
  unclear: { icon: ShieldQuestion, title: "Not much found about them", tone: "bg-waiting-soft text-waiting" },
  warning: { icon: ShieldAlert, title: "Read this before you apply", tone: "bg-destructive-soft text-destructive" },
} as const;

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};

// "Check this company": Olostep searches the web and reads pages about the
// company, then we show what it found and the pages it came from.
export function CompanyCheckPanel({ org, role }: { org: string; role: string }) {
  // Runs outside this screen (lib/bg-jobs.ts): leave the page and it still
  // finishes; the answer is here when you come back, and Pip says it's done.
  const key = `company-check:${org}|${role}`;
  const job = useJob<{ check: CompanyCheck | null; message?: string | null }>(key);
  const [mine, setMine] = useState<{ check: CompanyCheck | null; message?: string | null } | null>(null);
  const answer = mine ?? job.result ?? null;
  const check = answer?.check ?? null;
  const msg = job.error ?? answer?.message ?? null;
  const pending = job.running;

  const run = () => {
    const here = location.pathname + location.search;
    void runJob(key, { label: `Checking ${org}…`, href: here, done: (r) => ({ title: `${org} is checked`, text: r.check ? "See what Olostep found about them." : (r.message ?? "Nothing clear came back."), href: here }) }, () => checkCompanyAction(org, role)).then((r) => r && setMine(r));
  };

  if (!check) {
    return (
      <section className="rounded-xl border border-border p-4">
        <h3 className="text-sm font-bold">Is {org} real?</h3>
        <p className="mt-1 text-sm text-muted-foreground">Olostep searches the web and reads pages about them: what they do, how big they are, and any scam reports.</p>
        <Button variant="outline" size="sm" className="mt-3" disabled={pending} onClick={run}>
          {pending ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
          {pending ? "Checking, about 20 seconds" : "Check this company"}
        </Button>
        {msg && <p className="mt-2 text-sm text-muted-foreground">{msg}</p>}
      </section>
    );
  }

  const v = VERDICT[check.verdict];
  const facts = [
    ["What they do", check.whatTheyDo],
    ["Founded", check.founded],
    ["Size", check.size],
    ["Based in", check.basedIn],
  ].filter((f): f is [string, string] => !!f[1]);

  return (
    <section className="pp-rise overflow-hidden rounded-xl border border-border" style={{ animationDuration: "0.3s" }}>
      <p className={cn("flex items-center gap-2 px-4 py-2.5 text-sm font-bold", v.tone)}>
        <v.icon className="size-4" /> {v.title}
      </p>
      <div className="flex flex-col gap-3 p-4 text-sm">
        {facts.length > 0 && (
          <dl className="grid gap-1.5">
            {facts.map(([k, val]) => (
              <div key={k} className="grid grid-cols-[100px_1fr] gap-2">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-medium">{val}</dd>
              </div>
            ))}
          </dl>
        )}
        {check.warnings.length > 0 && (
          <ul className="grid gap-1">
            {check.warnings.map((w) => (
              <li key={w} className="rounded-lg bg-destructive-soft px-2.5 py-1.5 text-xs font-semibold text-destructive">{w}</li>
            ))}
          </ul>
        )}
        {check.good.length > 0 && (
          <ul className="grid gap-1">
            {check.good.map((g) => (
              <li key={g} className="rounded-lg bg-ok-soft px-2.5 py-1.5 text-xs font-semibold text-ok-ink">{g}</li>
            ))}
          </ul>
        )}
        {(check.website || check.sources.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {[check.website, ...check.sources]
              .filter((s, i, all): s is string => !!s && all.indexOf(s) === i)
              .slice(0, 5)
              .map((s) => (
                <a key={s} href={/^https?:/.test(s) ? s : `https://${s}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold hover:underline">
                  {host(/^https?:/.test(s) ? s : `https://${s}`)} <ArrowUpRight className="size-3" />
                </a>
              ))}
          </div>
        )}
        <p className="text-xs text-muted-foreground">Checked by Olostep on {new Date(check.checkedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}. Always read the sources yourself.</p>
      </div>
    </section>
  );
}
