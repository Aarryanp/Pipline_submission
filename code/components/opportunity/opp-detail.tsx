"use client";

import { useState, useTransition } from "react";
import { ArrowLeft, ArrowUpRight, Bookmark, Check, Clock, IndianRupee, MapPin, Share2, Users } from "lucide-react";
import type { Match } from "@/lib/match";
import type { TrackStatus } from "@/lib/types";
import { KIND_LABEL, daysLeft, deadlineText, matchPercent, matchWords, placeText } from "@/lib/opportunity-format";
import { markNotForMe, trackOpportunity, untrack } from "@/app/(app)/opportunities/actions";
import { NOT_FOR_ME_REASONS } from "@/lib/match";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FitBadge } from "./opp-row";
import { OrgLogo } from "./org-logo";
import { CompanyCheckPanel } from "./company-check";
import { JoinPanel } from "./join-panel";
import { AddToCalendar } from "@/components/add-to-calendar";
import { SOURCE_LABEL, sourceOf } from "@/lib/more-sources";

// The full opportunity: why it fits (as a route line), the facts, the skills
// it asks for, and Save / I applied / Apply on Unstop.
export function OppDetail({ m, status, joinedId = null, signedIn, onClose, onStatus, onNotForMe }: { m: Match; status: TrackStatus | null; joinedId?: string | null; signedIn: boolean; onClose: () => void; onStatus?: (s: TrackStatus | null) => void; onNotForMe?: () => void }) {
  const o = m.opportunity;
  const [state, setState] = useState<TrackStatus | null>(status);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const left = daysLeft(o.deadline);

  const set = (next: TrackStatus | null) =>
    start(async () => {
      setMsg(null);
      const before = state;
      setState(next);
      onStatus?.(next);
      const r = next ? await trackOpportunity(o, next) : await untrack(o.id);
      if (!r.ok) {
        setState(before);
        onStatus?.(before);
        setMsg(r.message ?? "Couldn't save that.");
      }
    });

  const facts = [
    o.pay && { icon: IndianRupee, label: o.kind === "hackathons" || o.kind === "competitions" ? "Prizes" : "Pay", value: o.pay.replace(/^₹/, "₹") },
    placeText(o) && { icon: MapPin, label: "Where", value: placeText(o)! },
    deadlineText(o.deadline) && { icon: Clock, label: "Deadline", value: deadlineText(o.deadline)!, warn: left !== null && left <= 3 },
    o.applicants !== null && { icon: Users, label: "Applied", value: o.applicants.toLocaleString("en-IN") },
  ].filter(Boolean) as { icon: typeof Clock; label: string; value: string; warn?: boolean }[];

  return (
    <article key={o.id} className="pp-rise flex flex-col gap-5" style={{ animationDuration: "0.35s" }}>
      <button type="button" onClick={onClose} className="press -mb-2 inline-flex h-10 w-fit items-center gap-1.5 rounded-full border border-border bg-card pr-4 pl-3 text-sm font-semibold shadow-sm lg:hidden">
        <ArrowLeft className="size-4" /> All opportunities
      </button>

      <header className="flex items-start gap-3.5">
        <OrgLogo src={o.logo} name={o.org} className="size-14" />
        <div className="min-w-0 flex-1">
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary">{KIND_LABEL[o.kind]}</span>
          <h2 className="mt-1.5 text-[22px] font-bold leading-tight tracking-tight">{o.title}</h2>
          <p className="text-sm text-muted-foreground">{o.org}</p>
          <ShareButton title={o.title} org={o.org} url={o.url} />
        </div>
        <FitBadge fit={matchPercent(m)} size={56} />
      </header>
      <p className="-mt-3 text-xs text-muted-foreground">{matchPercent(m)}% match. {matchWords(m)}.</p>

      <div className="grid grid-cols-2 gap-2">
        {facts.map((f) => (
          <div key={f.label} className="rounded-xl bg-muted px-3 py-2.5">
            <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <f.icon className="size-3" /> {f.label}
            </p>
            <p className={cn("mt-0.5 text-sm font-bold", f.warn && "text-destructive")}>{f.value}</p>
          </div>
        ))}
      </div>

      {/* Phone: Save and Apply stay at the bottom of the screen. */}
      <div className="flex flex-wrap gap-2 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:border-t max-lg:border-border max-lg:bg-background/95 max-lg:px-4 max-lg:pt-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:backdrop-blur-xl">
        <a href={o.url} target="_blank" rel="noopener noreferrer" onClick={() => signedIn && !state && set("saved")} className={cn(buttonVariants(), "flex-1")}>
          Apply on {SOURCE_LABEL[sourceOf(o)]} <ArrowUpRight />
        </a>
        <Button variant="outline" disabled={pending} onClick={() => set(state ? null : "saved")} className="flex-1">
          <Bookmark className={cn(state && "fill-current")} />
          {state ? "Saved" : "Save"}
        </Button>
        {state && state !== "applied" && (
          <Button variant="secondary" disabled={pending} onClick={() => set("applied")} className="w-full">
            <Check /> I applied
          </Button>
        )}
        {state === "applied" && <p className="w-full text-center text-sm font-semibold text-ok-ink">Marked as applied. Follow it in My applications.</p>}
        {state === "saved" && o.deadline && (left ?? -1) >= 0 && (
          <AddToCalendar className="w-full justify-center" name={o.title} events={[{ uid: `deadline-${o.id}`, title: `Apply: ${o.title} (${o.org})`, date: o.deadline, url: o.url }]} />
        )}
        {msg && <p className="w-full text-sm text-destructive">{msg}</p>}
        {!signedIn && <p className="w-full text-xs text-muted-foreground">Sign in to save opportunities and track your applications.</p>}
      </div>

      {(o.kind === "hackathons" || o.kind === "competitions") && <JoinPanel o={o} signedIn={signedIn} joinedId={joinedId} />}

      {!o.id.startsWith("devfolio:") && <CompanyCheckPanel key={o.org} org={o.org} role={o.title} />}

      {m.reasons.length > 0 && (
        <section>
          <h3 className="mb-2.5 text-sm font-bold">Why it fits you</h3>
          <ol className="route">
            {m.reasons.map((r) => (
              <li key={r} className={cn("stop text-sm", /closes/i.test(r) ? "is-bad" : "is-ok")}>
                <span className="dot" />
                <span className="font-semibold">{r}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {o.skills.length > 0 && <SkillGap m={m} />}

      {o.summary && (
        <section>
          <h3 className="mb-1.5 text-sm font-bold">About it</h3>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{o.summary}</p>
          <a href={o.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
            Read the full listing <ArrowUpRight className="size-3.5" />
          </a>
        </section>
      )}

      {signedIn && !state && onNotForMe && <NotForMeButton m={m} onDone={onNotForMe} />}

      {o.eligible.length > 0 && <p className="text-xs text-muted-foreground">Open to: {o.eligible.join(", ")}</p>}
      <p className="text-xs text-muted-foreground">Listing from {SOURCE_LABEL[sourceOf(o)]}, read by Olostep.</p>
    </article>
  );
}

// The skills it asks for, split into the ones you have (ticked) and the ones
// you don't (dashed), with the gap in one line (7 Dec).
function SkillGap({ m }: { m: Match }) {
  const fit = m.fit;
  const have = new Set(fit?.have ?? []);
  return (
    <section>
      <h3 className="mb-1 text-sm font-bold">Skills they ask for</h3>
      {fit && fit.asked.length > 0 && (
        <p className="mb-2 text-[13px] text-muted-foreground">
          {fit.missing.length === 0
            ? "You have all of them."
            : fit.have.length === 0
              ? "None of these are on your profile or resume yet."
              : `You have ${fit.have.length} of ${fit.asked.length}. Missing: ${fit.missing.slice(0, 4).join(", ")}${fit.missing.length > 4 ? ` and ${fit.missing.length - 4} more` : ""}.`}
        </p>
      )}
      <ul className="flex flex-wrap gap-1.5">
        {m.opportunity.skills.map((s) => (
          <li
            key={s}
            className={cn(
              "flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
              have.has(s) ? "border-ok/40 bg-ok-soft text-ok-ink" : "border-dashed border-input text-muted-foreground",
            )}
          >
            {have.has(s) && <Check className="size-3" strokeWidth={3} />}
            {s}
          </li>
        ))}
      </ul>
    </section>
  );
}


// "Not for me", with a reason. Your own choice: it hides this listing and
// moves ones like it down (same field, same place, unpaid, same organiser).
function NotForMeButton({ m, onDone }: { m: Match; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="w-fit text-sm font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground">
        Not for me
      </button>
    );
  return (
    <section className="rounded-xl border border-border p-3.5">
      <p className="text-sm font-bold">Why isn&apos;t it for you?</p>
      <p className="mt-0.5 text-[13px] text-muted-foreground">It&apos;s hidden, and listings like it move down your list.</p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {NOT_FOR_ME_REASONS.map((r) => (
          <button
            key={r.key}
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await markNotForMe(m.opportunity, r.key);
                if (res.ok) onDone();
                else setError(res.message ?? "Couldn't save that.");
              })
            }
            className="press rounded-full border border-border bg-card px-3 py-1.5 text-[13px] font-semibold hover:border-foreground/30"
          >
            {r.label}
          </button>
        ))}
        <button type="button" onClick={() => setOpen(false)} className="px-2 text-[13px] text-muted-foreground underline underline-offset-4">
          Cancel
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </section>
  );
}

// Share (8 Dec, his ask): the phone's own share sheet where there is one,
// else the link is copied. It shares the listing's own page (Unstop,
// Devfolio...), so a friend without Pipline can open and apply.
function ShareButton({ title, org, url }: { title: string; org: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const text = `${title} (${org})`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  };
  return (
    <button type="button" onClick={share} className="press mt-1.5 inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground hover:text-foreground">
      {copied ? <Check className="size-3.5" /> : <Share2 className="size-3.5" />}
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}
