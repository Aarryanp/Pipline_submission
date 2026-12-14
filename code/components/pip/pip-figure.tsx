"use client";

import { useEffect, useRef } from "react";

export type PipMood = "idle" | "listening" | "thinking" | "talking" | "happy" | "wave" | "startled" | "look" | "wink" | "sleepy" | "hum" | "fly" | "dizzy" | "sad";

// Pip, the same little robot as in Handoff, drawn in the page ink so it fits light and dark mode. Its eyes follow the
// pointer, it blinks, breathes, waves hello, listens with rings that grow with your voice,
// thinks with a pulsing light and moves its mouth while it talks. All motion is CSS (globals.css, "Pip").
export function PipFigure({ mood, volume = 0, size = 76 }: { mood: PipMood; volume?: number; size?: number }) {
  const root = useRef<HTMLDivElement>(null);

  // Eyes follow the pointer, a few pixels at most.
  useEffect(() => {
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = root.current?.getBoundingClientRect();
        if (!box) return;
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height / 2);
        const length = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, length / 260) * 4;
        root.current?.style.setProperty("--lx", `${((dx / length) * reach).toFixed(2)}px`);
        root.current?.style.setProperty("--ly", `${((dy / length) * reach).toFixed(2)}px`);
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => { window.removeEventListener("pointermove", onMove); cancelAnimationFrame(frame); };
  }, []);

  return (
    <div ref={root} className="pip-fig" data-mood={mood} data-sync={mood === "talking" && volume > 0 ? "" : undefined} style={{ width: size, height: size, ["--vol" as string]: volume.toFixed(2) }} aria-hidden="true">
      <span className="pip-ring" /><span className="pip-ring two" />
      <svg viewBox="0 0 100 100">
        <ellipse className="pip-shadow" cx="50" cy="95" rx="22" ry="3.5" />
        <g className="pip-body">
          <path className="pip-stalk" d="M50 22 C50 15 53 10 58 8" />
          <circle className="pip-bulb" cx="59" cy="7.5" r="4.5" />
          <ellipse className="pip-arm left" cx="17" cy="71" rx="5" ry="8.5" />
          <ellipse className="pip-arm right" cx="83" cy="71" rx="5" ry="8.5" />
          <path className="pip-shell" d="M50 20 C73 20 85 37 85 58 C85 79 70 89 50 89 C30 89 15 79 15 58 C15 37 27 20 50 20 Z" />
          <g className="pip-face">
            <rect className="pip-eye" x="35" y="45" width="9" height="13" rx="4.5" />
            <rect className="pip-eye" x="56" y="45" width="9" height="13" rx="4.5" />
            <path className="pip-happy-eye" d="M35 53 Q39.5 46 44 53 M56 53 Q60.5 46 65 53" />
            <circle className="pip-cheek" cx="30" cy="64" r="3.5" />
            <circle className="pip-cheek" cx="70" cy="64" r="3.5" />
            <path className="pip-smile" d="M45 66.5 Q50 70.5 55 66.5" />
            <ellipse className="pip-mouth" cx="50" cy="68" rx="4" ry="3" />
          </g>
        </g>
        <g className="pip-dots"><circle cx="72" cy="16" r="2.6" /><circle cx="80" cy="11" r="2.6" /><circle cx="88" cy="6" r="2.6" /></g>
      </svg>
    </div>
  );
}
