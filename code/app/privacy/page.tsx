import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeSwitch } from "@/components/theme-switch";

export const metadata: Metadata = { title: "Privacy policy · Pipline", description: "What Pipline collects, why, who helps run it, and how to delete it." };

// Privacy policy (6 Dec), in plain words. Public: no sign-in needed. Google
// asks for one before an app that sends Gmail can be verified, so the Gmail
// part says exactly what we can and can't do. The contact address comes
// from NEXT_PUBLIC_PRIVACY_EMAIL (set in Vercel), so no personal address
// sits in the code.
const UPDATED = "6 December 2026";

export default function PrivacyPage() {
  const email = process.env.NEXT_PUBLIC_PRIVACY_EMAIL?.trim();
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-[var(--bar)] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/welcome" aria-label="Pipline home">
            <Logo />
          </Link>
          <ThemeSwitch />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pt-10 pb-24 sm:px-6">
        <Link href="/welcome" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back
        </Link>
        <p className="mt-8 text-xs font-bold tracking-[0.08em] text-muted-foreground uppercase">Last updated {UPDATED}</p>
        <h1 className="mt-2 text-[36px] leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-[48px]">Privacy policy</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-muted-foreground">
          What we keep about you, why, who helps run the app, and how to delete it. We don&apos;t sell your data or show ads.
        </p>

        <Part title="What we keep about you">
          <ul>
            <li><b>Your Google account basics</b> when you sign in: your name, email address and profile picture, through Supabase Auth.</li>
            <li><b>Your profile</b>: name, city, year, what you do and offer, your About text, your projects and links, and a photo if you add one.</li>
            <li><b>Your resume</b>: the PDF you upload is read once to fill in your resume and profile. We keep the resume text you see in the app, not the PDF file.</li>
            <li><b>What you track</b>: internships, jobs and hackathons you save, apply to or join, your notes, and event checklists and team links you make.</li>
            <li><b>Your client work</b>: your searches, the businesses found for you, what we measured on their websites, the email drafts, and whether you approved, sent or skipped them.</li>
            <li><b>Small settings in your browser</b>, like dark mode or whether you&apos;ve seen the intro. These stay on your device.</li>
          </ul>
        </Part>

        <Part title="Gmail: what we can and can't do">
          <p>Connecting Gmail is optional. Connecting for sending lets Pipline send approved pitches from your address. You can separately allow reply alerts in Settings. Google then grants access to message metadata (<code>gmail.metadata</code>).</p>
          <ul>
            <li>We <b>only send an email after you press Approve</b> on that email. Nothing is ever sent on its own.</li>
            <li>For reply alerts, Pipline checks message IDs, labels and times on threads started by a Pipline pitch. It saves a reply ID and time against the pitch. Message bodies stay in Gmail.</li>
            <li>The sign-in key Google gives us is stored locked (encrypted), and only our server can use it.</li>
            <li>You can disconnect any time in Settings, or remove Pipline at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">myaccount.google.com/permissions</a>.</li>
          </ul>
          <p>Pipline&apos;s use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, including its Limited Use requirements. We don&apos;t use Gmail data for ads, don&apos;t sell it, and don&apos;t use it to train AI models.</p>
        </Part>

        <Part title="About the businesses we find">
          <p>To find clients, Pipline looks at public business information: business websites, Google Maps listings and public web search results. It keeps the business name, website, what was measured on the site, and a contact email or phone number published by the business. A business can ask us to remove its details, and the page we make for it can be deleted when it says no.</p>
        </Part>

        <Part title="Who helps us run Pipline">
          <p>These services handle data for us, only to do the job described:</p>
          <ul>
            <li><b>Supabase</b> stores your account and data (database and photo storage).</li>
            <li><b>Vercel</b> runs the app.</li>
            <li><b>Google</b>: sign-in, Gmail sending and optional reply detection, PageSpeed Insights to time business websites, and Google Maps to find businesses and show them on a map.</li>
            <li><b>Google Gemini</b> reads your resume, matches you to openings, writes email drafts and answers Pip&apos;s chat. While Pipline uses Gemini&apos;s free plan, Google may use what&apos;s sent to it to improve its services, so don&apos;t put anything in your resume or chats you wouldn&apos;t want read by a machine.</li>
            <li><b>Olostep</b> reads public web pages: business websites, job and internship listings on Unstop, Internshala, Devfolio, Wellfound and NCS (the government's National Career Service), and startup lists on Startup India and Y Combinator's directory.</li>
          </ul>
        </Part>

        <Part title="Who can see what">
          <ul>
            <li>Your profile and data are private to you. Other students can&apos;t see them.</li>
            <li>A business you email sees the email and, if it&apos;s linked, the page made for it.</li>
            <li>Anyone with an event&apos;s team link can see that event&apos;s checklist (not the rest of your account). You can make a new link to stop the old one working.</li>
          </ul>
        </Part>

        <Part title="Deleting your data">
          <p>
            Go to <Link href="/settings">Settings</Link> and choose <b>Delete my account and all my data</b>. Your account, profile, resume, tracked items, searches, drafts, Gmail connection and photos are deleted straight away. Saved copies of public web pages (business websites and listings) are shared by everyone and aren&apos;t tied to you.
          </p>
        </Part>

        <Part title="Changes and contact">
          <p>If this policy changes, we&apos;ll update the date at the top. For any question or request about your data, email {email ? <a href={`mailto:${email}`}>{email}</a> : <b>[contact email to be added]</b>}.</p>
        </Part>
      </main>
    </div>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 border-t border-border pt-8">
      <h2 className="text-[22px] font-extrabold tracking-tight">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 text-[16px] leading-relaxed [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:text-[14px] [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </section>
  );
}
