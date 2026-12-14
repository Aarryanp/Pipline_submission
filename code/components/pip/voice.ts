"use client";

// Sound for Pip (same as Handoff's Pip): a tiny "boop" when you press it, and its spoken voice,
// played a little higher than recorded so Pip sounds small and cute. `onLevel` reports loudness
// so Pip's mouth moves with the sound.

export const pitch = 1.1;
let shared: AudioContext | null = null;
let active = 0;
let closing: ReturnType<typeof setTimeout> | null = null;
function context() {
  if (closing) { clearTimeout(closing); closing = null; }
  if (!shared || shared.state === "closed") shared = new AudioContext();
  if (shared.state === "suspended") shared.resume().catch(() => {});
  return shared;
}
// 8 Dec: an audio channel left open after Pip spoke made his speakers glitch
// afterwards. Once nothing is playing, give the speakers back.
// 8 Dec (later): closing it straight away could pop on Android, so it is
// paused first (silent), then closed a few seconds later.
function release() {
  if (closing) clearTimeout(closing);
  closing = setTimeout(() => {
    closing = null;
    if (active > 0 || !shared) return;
    const ctx = shared;
    ctx.suspend().catch(() => {}).finally(() => {
      closing = setTimeout(() => {
        closing = null;
        if (active > 0 || shared !== ctx) return;
        shared = null;
        ctx.close().catch(() => {});
      }, 4000);
    });
  }, 1500);
}

// Two quick rising notes, like a small robot chirp.
export function boop() {
  try {
    const ctx = context();
    const now = ctx.currentTime;
    for (const [i, freq] of [660, 990].entries()) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + i * 0.07 + 0.06);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.07 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.1);
    }
    release();
  } catch {}
}

type Hooks = { onStart: () => void; onLevel: (level: number) => void; onEnd: () => void };
export type Playback = { stop: () => void; done: Promise<void> };

function player(hooks: Hooks, rate = pitch) {
  const ctx = context();
  active++;
  const gain = ctx.createGain();
  // A short fade in and out, so the speaker never gets a hard click.
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.85, ctx.currentTime + 0.05);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  gain.connect(analyser);
  analyser.connect(ctx.destination);
  const samples = new Uint8Array(analyser.frequencyBinCount);
  const sources: AudioBufferSourceNode[] = [];
  let at = 0;
  let frame = 0;
  let started = false;
  let stopped = false;
  let finish: () => void = () => {};
  const done = new Promise<void>((resolve) => { finish = resolve; });

  const meter = () => {
    analyser.getByteTimeDomainData(samples);
    let peak = 0;
    for (const v of samples) peak = Math.max(peak, Math.abs(v - 128));
    hooks.onLevel(Math.min(1, peak / 45));
    frame = requestAnimationFrame(meter);
  };
  const end = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    hooks.onLevel(0);
    hooks.onEnd();
    setTimeout(() => {
      for (const s of sources) try { s.disconnect(); } catch {}
      try { gain.disconnect(); analyser.disconnect(); } catch {}
      active = Math.max(0, active - 1);
      release();
    }, 80);
    finish();
  };
  const queue = (buffer: AudioBuffer) => {
    if (stopped) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(gain);
    at = Math.max(at, ctx.currentTime + 0.03);
    source.start(at);
    at += buffer.duration / rate;
    sources.push(source);
    if (!started) { started = true; hooks.onStart(); meter(); }
  };
  const finishAfterQueue = () => {
    // 8 Dec: fade the last moment to silence. The clip used to stop at full
    // volume, which made a crackle in the speaker at the end.
    const fade = 0.08;
    try {
      const from = Math.max(ctx.currentTime, at - fade);
      gain.gain.setValueAtTime(0.85, from);
      gain.gain.linearRampToValueAtTime(0, at);
    } catch {}
    const wait = Math.max(0, at - ctx.currentTime) * 1000 + 120;
    setTimeout(end, wait);
  };
  const stop = () => {
    if (stopped) return;
    const t = ctx.currentTime;
    try { gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0, t + 0.05); } catch {}
    for (const s of sources) try { s.stop(t + 0.06); } catch {}
    end();
  };
  return { ctx, queue, finishAfterQueue, stop, done, isStopped: () => stopped };
}

// A whole clip (WAV from the server, or a recorded MP3 hello).
// `rate` 1 plays the voice as recorded (Pip's intro); the default is a little higher.
export function playClip(data: ArrayBuffer, hooks: Hooks, rate = pitch): Playback {
  const p = player(hooks, rate);
  p.ctx.decodeAudioData(data).then((buffer) => { p.queue(buffer); p.finishAfterQueue(); }).catch(() => p.stop());
  return { stop: p.stop, done: p.done };
}
