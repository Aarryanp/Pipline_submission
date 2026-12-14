"use client";

import { useRef, useState } from "react";
import { ChevronDown, Volume2, VolumeX } from "lucide-react";

// The top of the welcome page (6 Dec): the promo video fills the whole first
// screen and fades in slowly. In Pip's galaxy it tells the problem first
// (40 applications, 0 replies, "What if someone helped?"), then Pip zooms in
// and shows the fix: reads your resume, ranks internships and jobs, turns
// hackathon rules into a checklist, finds clients who need your help. The
// video (public/pip/promo.mp4) was rendered frame by frame from our own
// animation and has its own cute sound effects. Browsers only autoplay
// muted video, so a "Sound" button turns them on. Scrolling on starts
// Pip's story.
// Phones get their own tall version (public/pip/promo-tall.mp4, same story,
// timings and sound, laid out for a portrait screen) so it fills the screen
// and its words stay readable, instead of a small strip of the wide video.
const TALL = "(max-aspect-ratio: 4/5)";
export function PipHero() {
  const video = useRef<HTMLVideoElement>(null);
  const [sound, setSound] = useState(false);
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    const on = !sound;
    v.muted = !on;
    if (on) {
      v.currentTime = 0; // start from the top so the sounds tell the whole story
      void v.play();
    }
    setSound(on);
  };
  return (
    <section className="ph">
      <video
        ref={video}
        className="ph-video"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-label="Pipline in 30 seconds: students apply everywhere and hear nothing back, then Pip reads their resume, ranks internships and jobs, turns hackathon rules into a checklist and finds clients who need their help"
      >
        <source src="/pip/promo-tall.mp4" media={TALL} type="video/mp4" />
        <source src="/pip/promo.mp4" type="video/mp4" />
      </video>
      <button type="button" onClick={toggle} className="ph-cue ph-sound" aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"}>
        {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />} Sound {sound ? "on" : "off"}
      </button>
      <a href="#story" className="ph-cue">
        Scroll for Pip&apos;s story <ChevronDown className="size-4" />
      </a>
    </section>
  );
}
