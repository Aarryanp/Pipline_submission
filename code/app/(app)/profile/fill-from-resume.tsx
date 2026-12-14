"use client";

import { runJob, useJob } from "@/lib/bg-jobs";
import { useRouter } from "next/navigation";
import { FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fillFromMyResume } from "./actions";

// Copy what's in your resume into the Profile (the same thing a new upload
// does), then show the fresh Profile, and Pip says what changed.
// Two looks (6 Dec): a bar at the top only while the Profile is still empty
// and has never been filled from the resume; otherwise a quiet "Update from
// resume" button at the very end, after Projects.
export function FillFromResume({ quiet = false }: { quiet?: boolean }) {
  const router = useRouter();
  // Runs outside this screen (lib/bg-jobs.ts), so leaving Profile doesn't stop it.
  const job = useJob<{ ok: boolean; message: string }>("fill-from-resume");
  const pending = job.running;
  const msg = job.error ?? job.result?.message ?? null;
  const run = () =>
    void runJob("fill-from-resume", { label: "Updating your Profile…", href: "/profile", done: (r) => (r.ok ? { title: "Profile updated from your resume", text: r.message } : null) }, fillFromMyResume).then((r) => {
      if (r?.ok) router.refresh();
    });

  if (quiet) {
    return (
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">{msg ?? "Changed your resume? Copy it into this Profile again."}</p>
        <Button variant="outline" size="sm" disabled={pending} onClick={run}>
          {pending ? <Loader2 className="animate-spin" /> : <FileText />} {pending ? "Updating…" : "Update from resume"}
        </Button>
      </div>
    );
  }

  return (
    <div className="settle mb-5 flex flex-wrap items-center gap-3 rounded-card border border-border bg-card p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
        <FileText className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">Fill this from your resume</span>
        <span className="block text-sm text-muted-foreground">{msg ?? "About, city, what you're looking for and offer, and your projects."}</span>
      </span>
      <Button variant="outline" disabled={pending} onClick={run}>
        {pending ? <Loader2 className="animate-spin" /> : null} {pending ? "Updating…" : "Update from resume"}
      </Button>
    </div>
  );
}
