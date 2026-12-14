import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { DotField } from "@/components/dot-field";
import { Logo } from "@/components/logo";
import { ThemeSwitch } from "@/components/theme-switch";
import { BigLine, MaskTitle, Seen, StackedHero } from "@/components/landing/landing-fx";
import { PipStory } from "@/components/landing/pip-story";
import { PipHero } from "@/components/landing/pip-hero";

export const metadata: Metadata = { title: "Welcome · Pipline" };

// First screen for someone who isn't signed in.
// Top: the split screen (plain words on the left, a dark panel on the right
// with an example of what Pipline did for one clinic). Below, as you
// scroll: big words slide sideways, then Pip tells the story of the problem
// and the fix (components/landing/pip-story.tsx), then questions.
// Every example uses made-up businesses, except the one real company check.
export default function WelcomePage() {
  return (
    <div className="relative flex min-h-dvh flex-1 flex-col">
      <DotField />

      <header className="sticky top-0 z-30 border-b border-border bg-[var(--bar)] pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center justify-between px-4 md:px-8">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeSwitch />
            <Link href="/sign-in" className="press rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
              Sign in
            </Link>
          </div>
        </div>
      </header>

      {/* ---- The split screen: stays put and sinks back as the page slides over it ---- */}
      <StackedHero>
        <PipHero />
      </StackedHero>

      <div className="lx-sheet">
      <BigLine words={["Internships", "Hackathons", "Clients", "Proof"]} />

      {/* ---- Pip tells the story: the problem, then what Pipline does ---- */}
      <PipStory />

      <main className="relative z-10 mx-auto w-full max-w-[1120px] px-4 pb-16 md:px-8">
        {/* ---- Questions ---- */}
        <section className="grid gap-8 border-t border-border py-16 md:py-24 lg:grid-cols-[320px_1fr] lg:gap-14">
          <div>
            <MaskTitle text="Questions" className="text-[28px] font-bold tracking-[-0.02em] md:text-[36px]" />
            <p className="mt-3 text-muted-foreground">Anything else? Sign in and ask Pip.</p>
          </div>
          <Seen className="lx-rows flex flex-col gap-3">
            {faqs.map(([q, a]) => (
              <details key={q} className="group rounded-card bg-card px-5 py-4 shadow-card">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent transition-transform group-open:rotate-180">
                    <ChevronDown className="size-4" />
                  </span>
                </summary>
                <p className="mt-2 leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </Seen>
        </section>

        <div className="-mx-4 md:-mx-8">
          <BigLine words={["Find", "Prove", "Pitch", "Approve"]} reverse />
        </div>

        {/* ---- Start ---- */}
        <section className="pp-reveal rounded-3xl bg-primary px-6 py-12 text-center text-primary-foreground md:py-16">
          <h2 className="text-[28px] font-bold tracking-tight md:text-4xl">Ready when you are.</h2>
          <p className="mx-auto mt-2 max-w-lg opacity-70">Sign in with Google or your email. Pip shows you around after setup.</p>
          <div className="mt-7 flex justify-center">
            <Link href="/sign-in" className="press rounded-xl bg-primary-foreground px-8 py-3 font-semibold text-primary">
              Get started
            </Link>
          </div>
        </section>

        <footer className="mt-10 text-center text-xs text-muted-foreground">
          Pipline. Websites read by Olostep, speed tested by Google PageSpeed, listings from Unstop, Internshala, Wellfound, Devfolio and NCS.{" "}
          <Link href="/privacy" className="font-semibold underline underline-offset-2 hover:text-foreground">
            Privacy policy
          </Link>
        </footer>
      </main>
      </div>
    </div>
  );
}

const faqs: [string, string][] = [
  ["Do I need to be an expert?", "No, but you need to be able to do what you offer, like making a slow site faster. Pipline finds the work, you do the fix."],
  ["Which email address do pitches come from?", "Your own Gmail, so replies come straight to you. Connecting Gmail is coming soon; until then you can copy the approved email."],
  ["Does it write emails without me?", "It writes a draft. You send it."],
  ["Where do the internships come from?", "Unstop, Internshala, Wellfound, Devfolio and NCS."],
];
