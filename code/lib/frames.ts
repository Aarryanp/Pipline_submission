// Loading frames from Google's phone test (7 Dec). Plain code, so tests can use it.

// One moment of the page opening on Google's test phone: when (ms after the
// tap) and a small JPEG of the screen at that moment.
export type Frame = { ms: number; data: string };

// Google keeps about 10 frames. We keep at most 6: the first, the last, and
// evenly spread ones between, leaving out frames that look the same as the one
// before (a blank screen for 3 seconds is one frame, not four).
export function pickFrames(items: { timing?: number; data?: string }[], max = 6): Frame[] {
  const all = items.filter((i): i is { timing: number; data: string } => typeof i.timing === "number" && typeof i.data === "string" && i.data.startsWith("data:image"));
  const changed = all.filter((f, i) => i === 0 || i === all.length - 1 || f.data !== all[i - 1].data);
  if (changed.length <= max) return changed.map((f) => ({ ms: Math.round(f.timing), data: f.data }));
  const out: Frame[] = [];
  for (let k = 0; k < max; k++) {
    const f = changed[Math.round((k * (changed.length - 1)) / (max - 1))];
    out.push({ ms: Math.round(f.timing), data: f.data });
  }
  return out;
}
