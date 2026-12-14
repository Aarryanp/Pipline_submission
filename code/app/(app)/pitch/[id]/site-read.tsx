import { FileText, Globe, Link2, Mail, Map as MapIcon, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { siteRead } from "@/lib/agent/olostep-audit";

// What Olostep learned about the business: how big the site is, which pages
// it read, the contacts it found and what they offer. Gives the student real
// things to say, and shows the proof behind the pitch.
export async function SiteRead({ website, index }: { website: string; index: number }) {
  const { audit, screenshot } = await siteRead(website);
  if (!audit && !screenshot) return null;
  const read = audit?.pagesRead.filter((p) => p.ok) ?? [];
  const services = audit?.profile?.services?.filter(Boolean).slice(0, 8) ?? [];
  const rows = audit
    ? [
        { icon: MapIcon, text: audit.pagesOnSite ? `${audit.pagesOnSite.toLocaleString("en-IN")} pages on the site` : "Couldn't map the site" },
        { icon: FileText, text: read.length ? `Read ${read.map((p) => p.kind).join(", ")}` : "No pages could be read" },
        { icon: Mail, text: audit.emails.length ? audit.emails.join(", ") : "No email on the site" },
        ...(audit.socials.length ? [{ icon: Globe, text: audit.socials.map((s) => s.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")).join(", ") }] : []),
        ...(audit.brokenLinks.length ? [{ icon: Link2, text: `Broken: ${audit.brokenLinks.map((l) => l.url.replace(/^https?:\/\/[^/]+/, "") || "/").join(", ")}` }] : []),
      ]
    : [];
  return (
    <Card className="settle" style={{ "--i": index } as React.CSSProperties}>
      <CardHeader>
        <CardTitle>What Olostep read</CardTitle>
        <CardDescription>Olostep mapped and read their website. Use it to make the email personal.</CardDescription>
      </CardHeader>
      <CardContent className="flex gap-4">
        <div className="min-w-0 flex-1">
          <ul className="flex flex-col gap-2 text-sm">
            {rows.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <r.icon className="size-3" />
                </span>
                <span className="min-w-0 break-words">{r.text}</span>
              </li>
            ))}
          </ul>
          {services.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Sparkles className="size-3.5" /> What they offer
              </p>
              <div className="flex flex-wrap gap-1.5">
                {services.map((s) => (
                  <span key={s} className="rounded-full bg-muted px-2.5 py-1 text-xs">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        {screenshot && (
          // Google's test-phone view of their home page.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={screenshot} alt="Their home page on a phone" className="hidden h-52 w-auto shrink-0 self-start rounded-2xl border-4 border-ink object-cover object-top sm:block" />
        )}
      </CardContent>
    </Card>
  );
}
