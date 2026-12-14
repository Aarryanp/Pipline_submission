import { DotField } from "@/components/dot-field";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/data";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in · Pipline" };

// Screen 1: Sign in. Google (main way) or an email link, both through Supabase Auth.
// Getting here and leaving are animated (6 Dec, "way too instant"): the page
// you came from fades away (components/page-moves.tsx), then the card rises
// in from a soft blur and its parts settle one after another.
// Already signed in (8 Dec: "Sign in" on the welcome page showed the form
// again): straight to Home. Inside Suspense so the page itself stays static.
async function SignedInGoHome() {
  if (await getViewer()) redirect("/home");
  return null;
}

export default function SignInPage() {
  return (
    <main className="pp-auth flex min-h-dvh flex-1 flex-col relative px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] sm:items-center sm:justify-center">
      <DotField />
      <Suspense>
        <SignedInGoHome />
      </Suspense>
      <div className="pp-auth-card w-full max-w-sm sm:rounded-2xl sm:bg-card sm:p-8 sm:shadow-card">
        <Link href="/welcome" aria-label="Back" className="-ml-2 inline-flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent sm:hidden">
          <ArrowLeft className="size-5" />
        </Link>
        <div className="settle" style={{ "--i": 3 } as React.CSSProperties}>
          <LogoMark icon className="mt-8 size-12 sm:mt-0" />
        </div>
        <h1 className="settle mt-6 text-3xl font-extrabold tracking-tight" style={{ "--i": 5 } as React.CSSProperties}>
          Sign in
        </h1>
        <p className="settle mt-2 text-muted-foreground" style={{ "--i": 6 } as React.CSSProperties}>
          Use Google, or get a sign-in link by email.
        </p>
        <div className="settle" style={{ "--i": 8 } as React.CSSProperties}>
          <Suspense>
            <SignInForm />
          </Suspense>
        </div>
        <p className="settle mt-8 text-center text-xs text-muted-foreground" style={{ "--i": 10 } as React.CSSProperties}>
          By signing in you agree to how we handle your data in our{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
            privacy policy
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
