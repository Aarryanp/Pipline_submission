"use client";

import { useEffect } from "react";

// A light "feel" when you press a real button: a tiny buzz on phones that allow
// it (Android), and the built-in iPhone tap buzz on Safari 18 and later. Only
// main actions (the filled buttons, send/save) and switches also get a very
// quiet tick. Nothing plays while scrolling or when you tap empty background:
// it listens for real clicks (a scroll is never a click) and skips anything as
// big as a card or the page itself. Turned off in Settings with "Tap feel"
// (saved on this device as pp-feel = "off").
export const FEEL_KEY = "pp-feel";
export const feelOn = () => {
  try {
    return localStorage.getItem(FEEL_KEY) !== "off";
  } catch {
    return true;
  }
};

const TAPPABLE = "button, a[href], [role=button], [role=switch], [role=radio], [role=tab], [role=menuitem], summary";
const QUIET = 0.012; // how loud the tick is (0 to 1); kept very low on purpose

let ctx: AudioContext | null = null;
function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

// One short rounded "tick": a low sine that fades out fast.
function tick(from: number, to: number, peak: number, len = 0.03) {
  const a = audio();
  if (!a) return;
  if (a.state === "suspended") a.resume().catch(() => {});
  const t = a.currentTime + 0.002;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + len);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

export function playTap(kind: "main" | "switch" = "main") {
  if (kind === "switch") tick(700, 560, QUIET * 0.8, 0.025);
  else tick(520, 380, QUIET, 0.035);
}

// iPhone Safari has no navigator.vibrate, but flipping a hidden iOS switch
// control gives the system's own light tap buzz (Safari 18+). Elsewhere it
// does nothing.
let iosSwitch: HTMLLabelElement | null = null;
function iosBuzz() {
  if (!iosSwitch) {
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.setAttribute("data-no-feel", "");
    label.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export function buzz(strong = false) {
  try {
    if ("vibrate" in navigator && typeof navigator.vibrate === "function") navigator.vibrate(strong ? 10 : 6);
    else iosBuzz();
  } catch {}
}

export function TapFeel() {
  useEffect(() => {
    let touch = false;
    const onDown = (e: PointerEvent) => {
      touch = e.pointerType === "touch";
    };
    const onClick = (e: MouseEvent) => {
      if (!e.isTrusted || e.button !== 0 || !feelOn()) return;
      const el = (e.target as Element | null)?.closest?.(TAPPABLE) as HTMLElement | null;
      if (!el || el.matches(":disabled, [aria-disabled=true]") || el.closest("[data-no-feel]")) return;
      // Skip big tappable areas (whole cards, rows, page-sized links): tapping
      // them feels like tapping the background.
      const r = el.getBoundingClientRect();
      if (r.width * r.height > window.innerWidth * window.innerHeight * 0.25 || r.height > 140) return;
      const role = el.getAttribute("role");
      const isSwitch = role === "switch" || role === "radio";
      const main = el.matches("[type=submit]") || /\bbg-primary\b|\bbg-foreground\b/.test(el.getAttribute("class") ?? "");
      if (touch) buzz(main);
      if (main || isSwitch) {
        try {
          playTap(isSwitch ? "switch" : "main");
        } catch {}
      }
    };
    window.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    window.addEventListener("click", onClick, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("click", onClick, { capture: true });
    };
  }, []);
  return null;
}
