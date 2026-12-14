"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PipFigure } from "@/components/pip/pip-figure";

export function SignInForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [google, setGoogle] = useState(false);
  // The hand-off to Google is playing (see GoogleHandoff below).
  const [leaving, setLeaving] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState(params.get("error") === "link" ? "That link has expired. Ask for a new one." : "");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setState("error");
      setError(error.message);
    } else {
      setState("sent");
    }
  }

  // Coming back with the Back button shows this page from memory: unstick the
  // button and take the hand-off screen away.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setGoogle(false);
      setLeaving(false);
      document.documentElement.classList.remove("pp-g-out");
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  async function signInWithGoogle() {
    setError("");
    setGoogle(true);
    try {
      const supabase = createClient();
      // This gets the address of Supabase's sign-in page (which sends you on
      // to Google). Before going, a short hand-off plays (6 Dec): the card
      // steps back, Google's "G" pops into the middle with its colours
      // drawing a ring around it, and Pip waves goodbye. The ring keeps
      // spinning until Google's page arrives. (Coming back signed in, the
      // app opens behind the "You're in" curtain.)
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback`, skipBrowserRedirect: true },
      });
      if (error) throw error;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!still) {
        document.documentElement.classList.add("pp-g-out");
        setLeaving(true);
      }
      setTimeout(() => window.location.assign(data.url), still ? 0 : 1100);
      // Still on this page after 12 seconds: the sign-in server didn't answer
      // (wrong address, paused project, or the network blocks it). Say so.
      setTimeout(() => {
        document.documentElement.classList.remove("pp-g-out");
        setLeaving(false);
        setGoogle(false);
        setError("Google didn't open: the sign-in server isn't answering. Check your connection and try again.");
      }, 12_000);
    } catch (e) {
      document.documentElement.classList.remove("pp-g-out");
      setLeaving(false);
      setGoogle(false);
      setError(`Couldn't start Google sign-in: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (state === "sent") {
    return (
      <div className="mt-6 flex gap-3 pp-rise rounded-2xl bg-card p-4 text-sm shadow-card">
        <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          Check <span className="font-medium">{email}</span> for a sign-in link. You can close this tab.
        </p>
      </div>
    );
  }

  return (
    <>
    {leaving && createPortal(<GoogleHandoff />, document.body)}
    <Button type="button" variant="secondary" size="lg" className="mt-8 w-full" disabled={google} onClick={signInWithGoogle}>
      <GoogleIcon /> {google ? "Opening Google…" : "Continue with Google"}
    </Button>
    <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
      <div className="h-px flex-1 bg-border" /> or use your email <div className="h-px flex-1 bg-border" />
    </div>
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <Label htmlFor="email">Email</Label>
      <Input
        id="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" disabled={state === "sending"} className="mt-1">
        {state === "sending" ? "Sending…" : "Email me a link"}
      </Button>
    </form>
    </>
  );
}

// The screen between pressing "Continue with Google" and Google's page:
// the "G" in a white disc, a ring in Google's four colours drawing around it
// and then spinning (it's the "loading" sign while Google opens), Pip waving,
// and a plain line about what happens next.
const RING = ["#4285F4", "#EA4335", "#FBBC05", "#34A853"];

function GoogleHandoff() {
  return (
    <div className="pp-g-leave fixed inset-0 z-[300] flex flex-col items-center justify-center bg-background px-6 text-center" role="status" aria-live="polite">
      <div className="relative flex size-32 items-center justify-center">
        <svg className="pp-g-ring absolute inset-0 size-full" viewBox="0 0 120 120" aria-hidden>
          {RING.map((color, i) => (
            <circle
              key={color}
              className="pp-g-arc"
              style={{ "--i": i } as React.CSSProperties}
              cx="60"
              cy="60"
              r="56"
              fill="none"
              stroke={color}
              strokeWidth="5"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="19 81"
              strokeDashoffset={-25 * i}
              transform="rotate(-90 60 60)"
            />
          ))}
        </svg>
        <span className="pp-g-dot flex size-[88px] items-center justify-center rounded-full bg-card shadow-card">
          <GoogleIcon className="size-10" />
        </span>
      </div>
      <div className="pp-g-up mt-9 flex items-end gap-3" style={{ "--d": "520ms" } as React.CSSProperties}>
        <PipFigure mood="wave" size={52} />
        <p className="mb-2 rounded-2xl rounded-bl-md border border-border bg-card px-4 py-2 text-[15px] font-semibold shadow-card">See you in a sec!</p>
      </div>
      <p className="pp-g-up mt-6 text-xl font-extrabold tracking-[-0.02em]" style={{ "--d": "640ms" } as React.CSSProperties}>
        Taking you to Google
      </p>
    </div>
  );
}

// Google's "G" logo (Lucide has no brand icons).
function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}
