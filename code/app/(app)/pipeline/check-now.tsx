"use client";

import { useState } from "react";
import { runJob, useJob } from "@/lib/bg-jobs";
import { useRouter } from "next/navigation";
import { Loader2, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";

// "Found, not checked yet" (6 Dec): a run found this business but stopped
// before checking it (the page was closed, or a new search started). This
// checks it now, the same way a run does. If the connection drops, the
// server keeps going and this asks for the saved result instead.
export function CheckNow({ companyId, again = false }: { companyId: string; again?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const [line, setLine] = useState("");

  const job = useJob(`check-now:${companyId}`);
  const run = () => void runJob(`check-now:${companyId}`, { label: "Checking a business…", href: "/pipeline", done: () => ({ title: "Business checked", text: "See what was found in Clients." }) }, check);

  async function check() {
    setState("busy");
    setLine("Opening their website… this takes about a minute.");
    let done = false;
    try {
      const res = await fetch("/api/agent/company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, stream: true }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `The server answered ${res.status}`);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const l of lines) {
          if (!l.trim()) continue;
          const msg = JSON.parse(l);
          if (msg.type === "step" && msg.label) setLine(msg.label);
          if (msg.type === "result") done = true;
          if (msg.type === "error") throw new Error(msg.error);
        }
      }
    } catch (e) {
      if (!(e instanceof TypeError)) {
        setState("error");
        setLine(e instanceof Error ? e.message : "Checking failed");
        return;
      }
    }
    // The connection dropped: the server is still checking, so wait for its saved result.
    for (let i = 0; !done && i < 48; i++) {
      setLine("Still checking…");
      await new Promise((r) => setTimeout(r, 5000));
      const j = await fetch(`/api/agent/company?companyId=${encodeURIComponent(companyId)}`, { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => ({}));
      if (j.stage) done = true;
    }
    if (!done) {
      setState("error");
      setLine("Couldn't get the result. Check your connection and try again (it picks up the saved work).");
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <Button onClick={run} disabled={state === "busy" || job.running}>
        {state === "busy" || job.running ? <Loader2 className="animate-spin" /> : <ScanSearch />}
        {state === "busy" || job.running ? "Checking…" : state === "error" ? "Try again" : again ? "Check again" : "Check it now"}
      </Button>
      {line && <p className={state === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{line}</p>}
    </div>
  );
}
