import { CountUp } from "@/components/stats-band";
import type { Metadata } from "next";
import { getResults } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loading } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { PageHeader } from "@/components/page-header";
import { SampleNote } from "@/components/sample-note";
import { ExportButton } from "./export-button";
import { ClientsBack } from "@/components/clients-back";

export const metadata: Metadata = { title: "Results · Pipline" };

// Screen 6: Results. The numbers for the demo: what was sent, opened and
// answered, and whether audit pitches beat generic ones.
export default function ResultsPage() {
  return (
    <Screen>
      <Reveal fallback={<Loading rows={2} />}>
        <Results />
      </Reveal>
    </Screen>
  );
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

async function Results() {
  const { results: r, sample } = await getResults();
  const user = await getSessionUser();
  const stats = [
    { label: "Emails sent", value: r.sent },
    { label: "Pages opened", value: r.opened, note: `${pct(r.opened, r.sent)}% of sent` },
    { label: "Replies", value: r.replied, note: `${pct(r.replied, r.sent)}% of sent` },
    { label: "Positive replies", value: r.positive },
  ];
  const compare = [
    { label: "Audit pitch", ...r.audit },
    { label: "Generic pitch", ...r.generic },
  ];
  const best = Math.max(...compare.map((c) => pct(c.replied, c.sent)), 1);

  return (
    <>
      <ClientsBack />
      <PageHeader
        title="Results"
        description="How your pitches to businesses are doing."
        actions={<ExportButton results={r} />}
      />
      {sample && <SampleNote signedIn={Boolean(user)}>Made-up numbers. Yours show after your first emails go out.</SampleNote>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {stats.map((s, i) => (
          <div key={s.label} className="settle rounded-card border border-border bg-card px-5 py-4" style={{ "--i": i } as React.CSSProperties}>
            <p className={i === 2 ? "text-[32px] font-bold leading-none tracking-[-0.02em] text-ok-ink tabular-nums" : "text-[32px] font-bold leading-none tracking-[-0.02em] tabular-nums"}>
              <CountUp to={s.value} delay={i * 90} />
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {s.label}
              {s.note && <span className="text-muted-foreground/70"> · {s.note}</span>}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:mt-5 lg:grid-cols-2 lg:gap-5">
        <Card className="settle" style={{ "--i": 4 } as React.CSSProperties}>
          <CardHeader>
            <CardTitle>Audit pitch vs generic pitch</CardTitle>
            <CardDescription>Reply rate for each kind of email, sent to similar businesses.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {compare.map((c) => {
              const rate = pct(c.replied, c.sent);
              return (
                <div key={c.label}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-bold">{c.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {rate}% · {c.replied} of {c.sent}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-muted">
                    <div
                      className={(c.label === "Audit pitch" ? "bg-primary" : "bg-muted-foreground/40") + " pp-grow h-full origin-left rounded-full"}
                      style={{ width: `${(rate / best) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="settle" style={{ "--i": 5 } as React.CSSProperties}>
          <CardHeader>
            <CardTitle>Skills to learn next</CardTitle>
            <CardDescription>Problems the agent found that your skills don&apos;t cover yet.</CardDescription>
          </CardHeader>
          <CardContent>
            {r.skillGaps.length === 0 ? (
              <p className="text-sm text-muted-foreground">None yet.</p>
            ) : (
              <ul className="divide-y">
                {r.skillGaps.map((g) => (
                  <li key={g.skill} className="flex justify-between py-2 text-sm">
                    <span>{g.skill}</span>
                    <span className="text-muted-foreground">
                      {g.count} {g.count === 1 ? "business" : "businesses"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
