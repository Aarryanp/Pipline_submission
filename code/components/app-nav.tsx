"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Briefcase, Check, ChevronDown, GraduationCap, Home } from "lucide-react";
import { cn } from "@/lib/utils";

// The app's main menu: Home, Opportunities, Clients. On laptops: tabs along
// the top bar. On phones: a pill along the bottom. Profile opens from the
// round photo button on the right of the top bar (5 Dec: one way in, not two).
// Two ways to earn, side by side: Clients (local businesses the agent
// pitches) and Opportunities (internships, jobs, hackathons from Unstop).
// "My applications" (the tracker, /tracker) lives inside Opportunities.
const tabs = [
  { href: "/home", label: "Home", icon: Home, match: ["/home"] },
  { href: "/opportunities", label: "Opportunities", icon: GraduationCap, match: ["/opportunities", "/tracker", "/joined"] },
  { href: "/pipeline", label: "Clients", icon: Briefcase, match: ["/pipeline", "/pitch", "/search", "/results", "/map"] },
];

// Small number on a tab when something there needs you (Clients: the
// "Needs you" cards).
export type NavBadges = Partial<Record<string, number>>;

function Badge({ n, className }: { n?: number; className?: string }) {
  if (!n) return null;
  return (
    <span aria-label={`${n} waiting`} className={cn("absolute flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-foreground px-1 text-[10.5px] font-bold leading-none text-background ring-2 ring-background tabular-nums", className)}>
      {n > 9 ? "9+" : n}
    </span>
  );
}

function isActive(pathname: string, match: string[]) {
  return match.some((m) => pathname === m || pathname.startsWith(m + "/"));
}

// Phones and small screens: a pill along the bottom.
export function BottomTabs({ badges = {} }: { badges?: NavBadges }) {
  const pathname = usePathname();
  const activeIndex = tabs.findIndex((t) => isActive(pathname, t.match));
  return (
    <nav style={{ viewTransitionName: "tabbar" }} className="fixed inset-x-14 bottom-[calc(env(safe-area-inset-bottom)+10px)] z-40 mx-auto max-w-[300px] lg:hidden">
      <div className="relative grid grid-cols-3 rounded-full border border-border bg-popover p-1.5 shadow-card">
        {/* The solid pill slides under whichever tab is open. */}
        <span
          aria-hidden
          className="absolute top-1.5 bottom-1.5 left-1.5 rounded-full bg-primary transition-[translate,opacity] duration-[380ms] ease-[cubic-bezier(0.3,1.3,0.5,1)]"
          style={{
            width: `calc((100% - 12px) / ${tabs.length})`,
            translate: `${Math.max(activeIndex, 0) * 100}% 0`,
            opacity: activeIndex < 0 ? 0 : 1,
          }}
        />
        {tabs.map(({ href, label, icon: Icon, match }) => {
          const active = isActive(pathname, match);
          return (
            <Link
              key={href}
              href={href}
              prefetch
              transitionTypes={["tab"]}
              data-tour={`nav-${label.toLowerCase()}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press relative flex min-w-0 flex-col items-center gap-0.5 rounded-full py-1.5 text-[10.5px] font-semibold tracking-[-0.02em] whitespace-nowrap text-muted-foreground transition-colors duration-300",
                active && "text-primary-foreground",
              )}
            >
              <Icon className={cn("size-[21px] transition-transform duration-300", active && "-translate-y-px")} strokeWidth={active ? 2.2 : 1.8} />
              <Badge n={badges[href]} className="top-0 left-[calc(50%+6px)]" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// Laptops: tabs in the top bar, the open one underlined. Pointing at
// Opportunities or Clients drops a large menu under the bar (5 Dec, after
// rh.design): the main places as big words on the left, shortcuts in small
// columns, and one highlighted card on the right. Clicking the tab itself
// still goes straight to the page.
type MenuLink = { label: string; href: string; hint?: string };
type Menu = {
  big: MenuLink[];
  columns: { title: string; links: MenuLink[] }[];
  feature: { eyebrow: string; title: string; href: string; cta: string; picture: "checklist" | "proof" };
};

const MENUS: Record<string, Menu> = {
  "/opportunities": {
    big: [
      { label: "Browse", href: "/opportunities", hint: "Listings from Unstop, Internshala and more, ranked for you" },
      { label: "My applications", href: "/tracker", hint: "Saved, applied, selected" },
      { label: "Joined", href: "/joined", hint: "Hackathons you're in, as checklists" },
    ],
    columns: [
      {
        title: "By kind",
        links: [
          { label: "For you", href: "/opportunities" },
          { label: "Internships", href: "/opportunities?k=internships" },
          { label: "Jobs", href: "/opportunities?k=jobs" },
          { label: "Hackathons", href: "/opportunities?k=hackathons" },
          { label: "Competitions", href: "/opportunities?k=competitions" },
        ],
      },
      {
        title: "Better matches",
        links: [
          { label: "Your skills", href: "/profile" },
          { label: "Your resume", href: "/profile/resume" },
          { label: "ATS check", href: "/profile/resume" },
        ],
      },
    ],
    feature: { eyebrow: "Brief2Proof", title: "Join a hackathon and get its brief as a checklist your team can tick off.", href: "/joined", cta: "Open Joined", picture: "checklist" },
  },
  "/pipeline": {
    big: [
      { label: "Inbox", href: "/pipeline", hint: "Every business the agent checked" },
      { label: "Find businesses", href: "/search", hint: "Pick a kind of business and a city" },
      { label: "Results", href: "/results", hint: "Sent, opened, replied" },
    ],
    columns: [
      {
        title: "Inbox",
        links: [
          { label: "Needs you", href: "/pipeline?show=needs" },
          { label: "Replied", href: "/pipeline?show=replied" },
          { label: "Sent", href: "/pipeline?show=sent" },
          { label: "All", href: "/pipeline?show=all" },
        ],
      },
      {
        title: "Sending",
        links: [
          { label: "Connect Gmail", href: "/settings" },
          { label: "What you offer", href: "/profile" },
          { label: "Your projects", href: "/profile" },
        ],
      },
    ],
    feature: { eyebrow: "Proof first", title: "Every pitch starts with a number Google measured.", href: "/search", cta: "Find businesses", picture: "proof" },
  },
};

export function TopTabs({ badges = {} }: { badges?: NavBadges }) {
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const later = (fn: () => void, ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  };

  // Close when the page changes or Escape is pressed.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(null);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const menu = open ? MENUS[open] : null;
  return (
    <nav aria-label="Main" className="hidden items-stretch gap-1 self-stretch lg:flex" onPointerLeave={() => later(() => setOpen(null), 160)} onPointerEnter={() => timer.current && clearTimeout(timer.current)}>
      {tabs.map(({ href, label, match }) => {
        const active = isActive(pathname, match);
        const hasMenu = Boolean(MENUS[href]);
        return (
          <Link
            key={href}
            href={href}
            data-tour={`nav-${label.toLowerCase()}`}
            prefetch
            transitionTypes={["tab"]}
            aria-current={active ? "page" : undefined}
            aria-expanded={hasMenu ? open === href : undefined}
            onPointerEnter={() => later(() => setOpen(hasMenu ? href : null), open ? 0 : 110)}
            onFocus={() => hasMenu && setOpen(href)}
            className={cn(
              "relative flex items-center gap-1.5 px-3.5 text-[15px] font-semibold text-muted-foreground transition-colors hover:text-foreground",
              "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground after:opacity-0 after:transition-opacity",
              (active || open === href) && "text-foreground",
              active && "after:opacity-100",
            )}
          >
            {label}
            {badges[href] ? (
              <span aria-label={`${badges[href]} waiting`} className="flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 text-[11px] font-bold leading-none text-background tabular-nums">
                {badges[href]}
              </span>
            ) : null}
            {hasMenu && <ChevronDown aria-hidden className={cn("size-3.5 transition-transform duration-200", open === href && "rotate-180")} />}
          </Link>
        );
      })}

      {menu && open && (
        <>
          {/* The page dims a little under the menu (clicks go through). */}
          <div aria-hidden className="pp-fade-in pointer-events-none absolute inset-x-0 top-full h-screen bg-black/25" />
          <div key={open} className="pp-menu-drop absolute inset-x-0 top-full border-b border-border bg-popover text-popover-foreground shadow-[0_24px_48px_-24px_rgb(0_0_0/0.35)]">
            <div className="mx-auto grid w-full max-w-[1280px] grid-cols-[1.15fr_1fr_0.95fr] gap-10 px-10 pt-8 pb-9">
              <div className="flex flex-col">
                <p className="mb-3 text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">Go to</p>
                {menu.big.map((l, i) => (
                  <Link key={l.href} href={l.href} transitionTypes={["tab"]} style={{ "--i": i } as React.CSSProperties} className="pp-menu-item group block py-1.5">
                    <span className="flex items-center gap-2.5 transition-transform duration-300 group-hover:translate-x-1.5">
                      <span className="text-[32px] leading-tight font-extrabold tracking-[-0.03em]">{l.label}</span>
                      <ArrowUpRight className="size-5 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                    </span>
                    {l.hint && <span className="block text-[13px] text-muted-foreground">{l.hint}</span>}
                  </Link>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-6 border-l border-border pl-10">
                {menu.columns.map((c, ci) => (
                  <div key={c.title}>
                    <p className="mb-3 text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">{c.title}</p>
                    <ul className="flex flex-col gap-2">
                      {c.links.map((l, i) => (
                        <li key={l.label} style={{ "--i": 2 + ci * 2 + i * 0.5 } as React.CSSProperties} className="pp-menu-item">
                          <Link href={l.href} className="text-[15px] font-medium text-muted-foreground transition-colors hover:text-foreground">
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <MenuFeature f={menu.feature} />
            </div>
          </div>
        </>
      )}
    </nav>
  );
}

function MenuFeature({ f }: { f: Menu["feature"] }) {
  return (
    <Link href={f.href} transitionTypes={["tab"]} style={{ "--i": 3 } as React.CSSProperties} className="pp-menu-item group flex flex-col overflow-hidden rounded-card bg-primary p-5 text-primary-foreground">
      <p className="text-[11px] font-bold tracking-[0.08em] uppercase opacity-70">{f.eyebrow}</p>
      <p className="mt-1.5 text-[17px] leading-snug font-bold">{f.title}</p>
      <div className="my-4 flex-1">
        {f.picture === "proof" ? (
          <p className="flex items-baseline gap-2">
            <span className="pp-mark text-[40px] leading-none font-extrabold tracking-tight">9.1 s</span>
            <span className="text-sm opacity-75">to open on a phone</span>
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm">
            {["Submit a 2-minute demo video", "Public GitHub repo", "Deck under 10 slides"].map((t, i) => (
              <li key={t} className="flex items-center gap-2">
                <span className={cn("flex size-4 items-center justify-center rounded-full border border-primary-foreground/40", i < 2 && "border-transparent bg-primary-foreground text-primary")}>
                  {i < 2 && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className={cn(i < 2 && "line-through opacity-60")}>{t}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary-foreground px-3.5 py-1.5 text-sm font-semibold text-primary transition-transform group-hover:translate-x-0.5">
        {f.cta} <ArrowUpRight className="size-3.5" />
      </span>
    </Link>
  );
}

// The round photo button on the right of the top bar: the way into Profile.
// It gets a ring while you're on Profile, Resume or Settings.
export function AvatarLink({ initial, photo, title }: { initial: string; photo: string | null; title: string }) {
  const pathname = usePathname();
  const active = isActive(pathname, ["/profile", "/settings"]);
  return (
    <Link
      href="/profile"
      prefetch
      transitionTypes={["tab"]}
      aria-label="Your profile"
      aria-current={active ? "page" : undefined}
      title={title}
      className={cn(
        "press flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-sm font-bold text-primary-foreground ring-offset-2 ring-offset-background transition-shadow",
        active ? "ring-2 ring-foreground" : "hover:ring-2 hover:ring-border",
      )}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="size-full object-cover" />
      ) : (
        initial
      )}
    </Link>
  );
}
