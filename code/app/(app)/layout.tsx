import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Splash } from "@/components/splash";
import { AvatarLink, BottomTabs, TopTabs } from "@/components/app-nav";
import { PhoneSearchLink, TopSearch } from "@/components/top-search";
import { DotField } from "@/components/dot-field";
import { NavProgress } from "@/components/nav-progress";
import { CalmVisits } from "@/components/calm-visits";
import { Logo } from "@/components/logo";
import { ThemeSwitch } from "@/components/theme-switch";
import { getLeads, getTracked, getViewer } from "@/lib/data";
import { needsYou } from "@/lib/needs-you";
import { Pip } from "@/components/pip/pip";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

// Shared frame for the student screens. Laptops: one top bar with the name,
// the main tabs (Home, Opportunities, Clients), then search,
// light/dark and your account on the right (Settings is inside Profile);
// screens use the width below it. Phones: name and buttons on top, a pill
// menu at the bottom.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-1 flex-col">
      <Splash />
      {/* Backup for proxy.ts: signed out means sign-in. */}
      <Suspense>
        <SignedInOnly />
      </Suspense>
      <Suspense>
        <NavProgress />
      </Suspense>
      <Suspense>
        <CalmVisits />
      </Suspense>
      <DotField />

      <header
        style={{ viewTransitionName: "topbar" }}
        className="sticky top-0 z-30 border-b border-border bg-[var(--bar)] pt-[env(safe-area-inset-top)] lg:pt-0"
      >
        <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-4 md:px-8 lg:h-16 lg:justify-start lg:gap-8 lg:px-10">
        <Link href="/home" className="flex h-12 items-center transition-opacity hover:opacity-60">
          <Logo />
        </Link>
        <Suspense>
          <Suspense fallback={<TopTabs />}>
            <MenuTop />
          </Suspense>
        </Suspense>
        <div className="flex items-center gap-2 lg:ml-auto">
          <Suspense>
            <TopSearch />
          </Suspense>
          <Suspense>
            <PhoneSearchLink />
          </Suspense>
          <ThemeSwitch />
          <Suspense>
            <Account />
          </Suspense>
        </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-[1280px] flex-1 px-4 pt-5 pb-32 md:px-8 lg:px-10 lg:pt-9 lg:pb-16">{children}</main>

      {/* Pip, the assistant, in the corner of every student screen. */}
      <Suspense>
        <StudentPip />
      </Suspense>

      {/* Phones: the menu shows first without numbers, then the numbers arrive. */}
      <Suspense>
        <Suspense fallback={<BottomTabs />}>
          <MenuBottom />
        </Suspense>
      </Suspense>
    </div>
  );
}

// Small numbers on the tabs: drafts to approve on Clients, saved listings
// closing within a few days on Opportunities.
async function badges() {
  await connection(); // the counts are live, never prerendered
  const [{ leads }, { items }] = await Promise.all([getLeads(), getTracked()]);
  const all = needsYou(leads, items);
  return { "/pipeline": all.filter((i) => i.kind === "pitch").length, "/opportunities": all.filter((i) => i.kind === "deadline").length };
}

async function MenuTop() {
  return <TopTabs badges={await badges()} />;
}

async function MenuBottom() {
  return <BottomTabs badges={await badges()} />;
}

async function Account() {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <Link href="/sign-in" className="press rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
        Sign in
      </Link>
    );
  }
  const name = viewer.student?.name?.trim() || viewer.email || "";
  return <AvatarLink initial={name.charAt(0).toUpperCase()} photo={viewer.student?.photo_url ?? null} title={name} />;
}

async function StudentPip() {
  const viewer = await getViewer();
  const userId = viewer?.userId ?? null;
  return <Pip key={userId ?? "visitor"} userId={userId} />;
}

// The app is for signed-in students (7 Dec). proxy.ts sends everyone else to
// sign-in before the screen loads; this catches the rare page that
// skipped that check (for example right after signing out in another tab).
async function SignedInOnly() {
  await connection();
  if (!(await getSessionUser())) redirect("/sign-in");
  return null;
}
