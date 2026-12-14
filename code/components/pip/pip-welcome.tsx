"use client";

import { useEffect, useState } from "react";
import { PipFigure, type PipMood } from "./pip-figure";
import { preloadTourShots, TOUR_SHOT_COUNT } from "./tour-demo";

// The start of the tour (6 Dec, Aarryan's design): the screen goes black,
// like the "You're in" curtain after Google sign-in, with only Pip in the
// middle. Pip says hi, then asks. "Show me around" lets the black slowly
// melt away into the app, where the tour picks up on the menu.
// Pip introduces itself first, slowly, and every line stays on screen until
// you pick an answer (Aarryan, 6 Dec).
// 7 Dec (Aarryan): Pip says hi the moment setup is done, a thin loading bar
// fills while the profile saves and the tour pictures load, and "Want a quick
// look around?" only comes once everything is ready.
const LINES = [
  { text: "Hi, I'm Pip, your assistant.", at: 0 },
  { text: "I find work that fits your skills, check hackathon rules, and help you reach local clients.", at: 2600 },
  { text: "Want a quick look around?", at: 0 },
];
// The question never comes before the second line has finished appearing.
const ASK_AFTER = 4300;
// Slow pictures never hold Pip up for longer than this.
const SHOTS_CAP = 8000;

export function PipWelcome({ onYes, onNo, saved = true }: { onYes: () => void; onNo: () => void; saved?: boolean }) {
  const [talking, setTalking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [loaded, setLoaded] = useState(0);
  const [timeUp, setTimeUp] = useState(false);
  const [shotsCapped, setShotsCapped] = useState(false);
  // Pip's black screen is up: the plain black cover from the first frame
  // (app/layout.tsx) can go.
  useEffect(() => {
    document.documentElement.removeAttribute("data-tour-black");
    preloadTourShots(() => setLoaded((n) => n + 1));
    const t = setTimeout(() => setShotsCapped(true), SHOTS_CAP);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const a = setTimeout(() => {
      setTalking(true);
    }, LINES[1].at);
    const b = setTimeout(() => setTimeUp(true), ASK_AFTER);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  const total = TOUR_SHOT_COUNT;
  const shotsDone = shotsCapped || loaded >= total;
  const ready = saved && shotsDone;
  const asking = ready && timeUp;
  const shown = asking ? 3 : talking ? 2 : 1;
  const mood: PipMood = asking ? "happy" : talking ? "talking" : "wave";
  // Saving counts as one more step on the bar.
  const progress = asking ? 1 : ((saved ? 1 : 0) + (shotsDone ? total : loaded)) / (total + 1);

  function leave(then: () => void) {
    setLeaving(true);
    then();
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Pip says hello" aria-busy={!asking} className={leaving ? "pw out" : "pw"}>
      <div className="pw-card">
        <div className="pw-pip">
          <PipFigure mood={mood} size={132} />
        </div>
        {/* All lines hold their place from the start, so nothing shifts as
            each one appears. The loading bar sits where the question will be. */}
        {LINES.map((l, n) => {
          const line = (
            <p key={`${n}${n < shown}`} aria-hidden={n >= shown} style={n >= shown ? { visibility: "hidden" } : undefined} className={n === 1 ? "pw-say pw-small" : "pw-say"}>
              {l.text.split(" ").map((w, i) => (
                <span key={i} style={{ ["--i" as string]: i }}>
                  {w}{" "}
                </span>
              ))}
            </p>
          );
          if (n !== LINES.length - 1) return line;
          return (
            <div key="ask" className="pw-ask">
              {line}
              <div className={asking ? "pw-load done" : "pw-load"} role="progressbar" aria-label="Getting things ready" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                <i style={{ transform: `scaleX(${Math.max(0.06, progress)})` }} />
              </div>
            </div>
          );
        })}
        <div className={asking ? "pw-actions on" : "pw-actions"}>
          <button type="button" onClick={() => leave(onYes)} className="press h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">
            Show me around
          </button>
          <button type="button" onClick={() => leave(onNo)} className="press h-11 rounded-full border border-border px-5 text-sm font-semibold">
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
