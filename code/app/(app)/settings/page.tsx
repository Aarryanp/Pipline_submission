import type { Metadata } from "next";
import { TourLink } from "@/components/tour-link";
import Link from "next/link";
import { ChevronRight, LogOut, PlayCircle, ShieldCheck } from "lucide-react";
import { InstallApp } from "@/components/install-app";
import { PushSwitch } from "@/components/push-controls";
import { PageHeader } from "@/components/page-header";
import { ProfileShell } from "@/components/profile-tabs";
import { Loading } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { getViewer } from "@/lib/data";
import type { Notify } from "./actions";
import { DeleteAccount, FeelSwitch, GmailControl, NotifySwitches, ThemePicker } from "./settings-controls";
import { gmailConnection, gmailLive } from "@/lib/gmail";

export const metadata: Metadata = { title: "Settings · Pipline" };

// Profile > Settings, in sections: Notifications, Appearance, Sending, Account.
// The title and tabs show at once; the sections wait for who's signed in.
export default function SettingsPage() {
  return (
    <Screen>
      <PageHeader title="Settings" tabbed description="Notifications, how the app looks, and your account." />
      <ProfileShell active="settings">
        <div className="max-w-3xl">
          <Reveal fallback={<Loading rows={3} />}>
            <Sections />
          </Reveal>
        </div>
      </ProfileShell>
    </Screen>
  );
}

async function Sections() {
  const viewer = await getViewer();
  const gmail = viewer ? await gmailConnection(viewer.userId).catch(() => null) : null;
  const saved = (viewer?.student as { notify?: Partial<Notify> } | null)?.notify ?? {};
  const notify: Notify = { replies: saved.replies ?? true, matches: saved.matches ?? true, deadlines: saved.deadlines ?? true };
  return (
        <div className="flex flex-col gap-6">
          <Group title="Notifications" hint="What Pip tells you about." index={0}>
            <NotifySwitches initial={notify} signedIn={Boolean(viewer)} />
            <PushSwitch signedIn={Boolean(viewer)} />
          </Group>

          <Group title="Appearance" index={1}>
            <Row label="Look" hint="Light, dark, or the same as your device.">
              <ThemePicker />
            </Row>
            <Row label="Tap feel" hint="A light buzz when you press a button, and a very quiet tick on main actions.">
              <FeelSwitch />
            </Row>
            <Row label="Install on your phone" hint="Opens full screen from your home screen." stack>
              <InstallApp />
            </Row>
            <TourLink className="press-soft flex items-center gap-3 px-5 py-4 text-[15px] font-semibold hover:bg-accent">
              <PlayCircle className="size-4 text-muted-foreground" />
              <span className="flex-1">Replay the tour</span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </TourLink>
          </Group>

          <Group title="Sending" index={2}>
            <Row
              label="Gmail"
              hint={gmail ? `Approved emails go from ${gmail.email}, so replies come straight to you.` : "Emails go from your own Gmail."}
              note={gmail ? (gmailLive() ? null : "Test mode: emails go to your own inbox, not to businesses.") : "In private testing: only Gmail addresses Pipline has approved can connect for now."}
            >
              <GmailControl email={gmail?.email ?? null} replyAccess={gmail?.replyAccess ?? false} signedIn={Boolean(viewer)} />
            </Row>
            <Row label="Daily limit" hint="At most 2 follow-ups per business. Follow-ups stop on any reply.">
              <span className="text-sm font-semibold tabular-nums">15 new pitches a day</span>
            </Row>
          </Group>

          <Group title="Account" index={3}>
            {viewer?.email && (
              <Row label="Signed in as" hint={viewer.email}>
                <span />
              </Row>
            )}
            <form action="/auth/sign-out" method="post">
              <button className="press-soft flex w-full items-center gap-3 px-5 py-4 text-left text-sm font-semibold hover:bg-accent">
                <LogOut className="size-4" /> Sign out
              </button>
            </form>
            <LinkRow href="/privacy" icon={ShieldCheck} label="Privacy policy" />
            <DeleteAccount signedIn={Boolean(viewer)} />
          </Group>
        </div>
  );
}

function Group({ title, hint, index, children }: { title: string; hint?: string; index: number; children: React.ReactNode }) {
  return (
    <section className="settle" style={{ "--i": index } as React.CSSProperties}>
      <h2 className="px-1 text-[17px] font-extrabold tracking-tight">{title}</h2>
      {hint && <p className="mb-2 px-1 text-[13px] text-muted-foreground">{hint}</p>}
      <div className={`${hint ? "" : "mt-2 "}divide-y divide-border overflow-hidden rounded-card border border-border bg-card`}>{children}</div>
    </section>
  );
}

function Row({ label, hint, note, stack, children }: { label: string; hint?: string; note?: string | null; stack?: boolean; children: React.ReactNode }) {
  return (
    <div className={stack ? "flex flex-col gap-3 px-5 py-4" : "flex flex-wrap items-center justify-between gap-4 px-5 py-4"}>
      <div className={stack ? "min-w-0" : "min-w-0 flex-1 basis-48"}>
        <p className="text-[15px] font-semibold">{label}</p>
        {hint && <p className="mt-0.5 text-sm [overflow-wrap:anywhere] text-muted-foreground">{hint}</p>}
        {note && <p className="mt-1.5 text-xs text-muted-foreground">{note}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function LinkRow({ href, icon: Icon, label }: { href: string; icon: typeof PlayCircle; label: string }) {
  return (
    <Link href={href} className="press-soft flex items-center gap-3 px-5 py-4 text-[15px] font-semibold hover:bg-accent">
      <Icon className="size-4 text-muted-foreground" />
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </Link>
  );
}
