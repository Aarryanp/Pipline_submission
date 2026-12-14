// Pip's server half: gathers what Pip may know about the student, asks
// an AI for a reply (see pipTalk), and makes Pip's voice with Gemini's speech models.
// Server only (it uses the Gemini key and the student's data).
import { askJson, hasAI, hasGemini } from "@/lib/gemini";
import { backupHear } from "@/lib/ai-backups";
import { getLeads, getMatchProfile, getTracked, getViewer } from "@/lib/data";
import { opportunityBoard } from "@/lib/agent/opportunities";
import { pipTips, type Tip } from "@/lib/pip-tips";
import { needsYou } from "@/lib/needs-you";
import { professionLabel } from "@/lib/profile-options";
import { getJoined, getJoinedOne } from "@/lib/joined";
import { nextDate, progress } from "@/lib/brief2proof";
import { DEFAULT_VOICE, isVoice, cleanReply, pipPrompt, pipSchema, voiceStyle, wav, type PipFacts, type PipListing, type Tone, type Turn } from "@/lib/pip";
import type { Match } from "@/lib/match";
import type { Opportunity } from "@/lib/unstop";
import { matchPercent } from "@/lib/opportunity-format";
import { listingIdFromParam } from "@/lib/more-sources";
import { cleanResume } from "@/lib/resume";

// The student's best matches (and the listing open on screen), from the same
// saved pages the Opportunities screen shows. Never a new Olostep read.
async function pipMatches(): Promise<Match[]> {
  const { student, example } = await getMatchProfile();
  if (example) return [];
  const board = await opportunityBoard(student, "", false).catch(() => null);
  if (!board) return [];
  const seen = new Set<string>();
  return [board.forYou, ...Object.values(board.byKind)]
    .flatMap((f) => f.matches)
    .filter((m) => (seen.has(m.opportunity.id) ? false : (seen.add(m.opportunity.id), true)))
    .sort((a, b) => b.score - a.score);
}

export async function findListing(id: string): Promise<Opportunity | null> {
  return (await pipMatches()).find((m) => m.opportunity.id === id)?.opportunity ?? null;
}

const asListing = (m: Match): PipListing => ({
  id: m.opportunity.id,
  title: m.opportunity.title,
  org: m.opportunity.org,
  kind: m.opportunity.kind,
  percent: matchPercent(m),
  missing: m.fit?.missing ?? [],
  deadline: m.opportunity.deadline,
});

export async function pipFacts(screen: string): Promise<PipFacts> {
  const full = screen.startsWith("/") ? screen.slice(0, 200) : "/home";
  const path = full.split("?")[0].slice(0, 120);
  const openListing = path === "/opportunities" ? new URLSearchParams(full.split("?")[1] ?? "").get("o") : null;
  const openId = /^\/joined\/([\w-]+)/.exec(path)?.[1] ?? null;
  const [viewer, tracked, joined, leads, open, matches] = await Promise.all([
    getViewer(),
    getTracked(),
    getJoined(),
    getLeads(),
    openId ? getJoinedOne(openId) : Promise.resolve({ item: null, sample: false }),
    pipMatches().catch(() => [] as Match[]),
  ]);
  const s = viewer?.student;
  const items = tracked.sample ? [] : tracked.items;
  const trackedRefs = new Set(items.map((i) => i.ref));
  const onScreen = openListing ? matches.find((m) => m.opportunity.id === listingIdFromParam(openListing)) : null;
  return {
    name: s?.name ?? null,
    signedIn: Boolean(viewer),
    skills: (s?.skill_types ?? []).map(professionLabel),
    interests: s?.interests ?? [],
    screen: path,
    saved: items.filter((i) => i.status === "saved").length,
    applied: items.filter((i) => i.status === "applied").length,
    interviews: items.filter((i) => i.status === "interview").length,
    pitchesWaiting: leads.sample ? 0 : needsYou(leads.leads, items).filter((i) => i.kind === "pitch").length,
    joined: (joined.sample ? [] : joined.items).slice(0, 6).map((j) => {
      const p = progress(j.kit);
      const next = nextDate(j.kit.dates, j.data.deadline);
      return { id: j.id, title: j.data.title, done: p.done, total: p.total, next: next ? `${next.label} on ${next.date}` : null };
    }),
    open: open.item ? { id: open.item.id, title: open.item.data.title, kit: open.item.kit } : null,
    matches: matches.filter((m) => !trackedRefs.has(m.opportunity.id)).slice(0, 12).map(asListing), // 8 Dec: 5 was too few to find a listing by name
    listing: onScreen ? asListing(onScreen) : null,
    drafts: leads.sample
      ? []
      : leads.leads.filter((l) => l.pitchId && (l.stage === "needs_approval" || l.followUpDue)).slice(0, 6).map((l) => ({ id: l.pitchId!, company: l.companyName, followUp: Boolean(l.followUpDue) })),
    resumeSkills: s?.resume ? cleanResume(s.resume).skills.map((x) => x.name) : [],
  };
}

// Which brain answers:
// - Typed messages go to the backups first (Groq, then Cerebras, then
//   OpenRouter; lib/ai-backups.ts): they answer in a second or two and have
//   big free limits, which leaves Gemini's small daily allowance (~20 calls
//   per model) for the jobs that need it. Gemini answers if they can't.
// - Voice clips go to Gemini first, since it listens and answers in one step.
//   If Gemini is out of breath, Groq's Whisper writes down what was said and
//   the backups answer that instead.
export async function pipTalk(facts: PipFacts, input: { text: string } | { audio: { mimeType: string; data: string } }, history: Turn[]) {
  if (!hasAI()) throw new Error("Pip is resting right now (no AI key is set).");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const typedTurn = async (typed: string) => {
    const raw = await askJson<unknown>(pipPrompt(facts, history, today, typed), pipSchema(), { temperature: 0.6, timeoutMs: 25_000, backupFirst: true });
    return { ...cleanReply(raw, facts), heard: typed };
  };
  if ("text" in input) return typedTurn(input.text);
  try {
    if (!hasGemini()) throw new Error("Gemini is busy or over its free limit right now.");
    const raw = await askJson<unknown>(pipPrompt(facts, history, today, null), pipSchema(), { temperature: 0.6, files: [input.audio], timeoutMs: 20_000 });
    return cleanReply(raw, facts);
  } catch (e) {
    const heard = await backupHear(input.audio);
    if (!heard) throw e;
    return typedTurn(heard);
  }
}

// ---------- Pip's voice ----------
// Gemini's speech models change names often, so the list is read from
// Gemini once and the newest Flash speech model goes first. Speech has its
// own small free daily limit; when it's used up, the browser's voice is used.
let speechModels: string[] | null = null;
// 8 Dec: remember what worked, so the next clip doesn't first try a model
// that fails or a style it refuses (each miss added seconds before Pip spoke).
let goodModel: string | null = null;
const noStyle = new Set<string>();
async function voices(key: string): Promise<string[]> {
  if (speechModels) return speechModels;
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  const body = (res?.ok ? await res.json().catch(() => ({})) : {}) as { models?: { name: string }[] };
  const names = (body.models ?? []).map((m) => m.name.replace(/^models\//, "")).filter((n) => /tts/i.test(n));
  const num = (n: string) => Number(/(\d+(?:\.\d+)?)/.exec(n)?.[1] ?? 0);
  names.sort((a, b) => Number(/lite|pro/.test(a)) - Number(/lite|pro/.test(b)) || num(b) - num(a));
  speechModels = [...new Set([...(process.env.PIP_TTS_MODEL ? [process.env.PIP_TTS_MODEL] : []), ...names, "gemini-2.5-flash-preview-tts"])].slice(0, 3);
  return speechModels;
}

export async function pipSpeak(text: string, tone: Tone, picked?: string): Promise<Uint8Array> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("no key");
  const voice = picked && isVoice(picked) ? picked : process.env.PIP_VOICE || DEFAULT_VOICE;
  // The style goes in as a system instruction, so the model never reads it
  // out loud; a model that refuses one (400) just gets the line.
  const body = (withStyle: boolean) =>
    JSON.stringify({
      ...(withStyle ? { systemInstruction: { parts: [{ text: `${voiceStyle(tone)}. Speak only the user's text, exactly as written.` }] } } : {}),
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    });
  const list = await voices(key);
  for (const model of goodModel ? [goodModel, ...list.filter((m) => m !== goodModel)] : list) {
    const ask = (withStyle: boolean) =>
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: body(withStyle),
        signal: AbortSignal.timeout(30_000),
      }).catch(() => null);
    let res = await ask(!noStyle.has(model));
    if (res?.status === 400 && !noStyle.has(model)) {
      noStyle.add(model);
      res = await ask(false);
    }
    if (!res?.ok) continue;
    const json = (await res.json().catch(() => ({}))) as { candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[] };
    const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
    if (!part?.data) continue;
    goodModel = model;
    const rate = Number(/rate=(\d+)/.exec(part.mimeType ?? "")?.[1] ?? 24000);
    return wav(new Uint8Array(Buffer.from(part.data, "base64")), rate);
  }
  throw new Error("Pip's voice is resting");
}

// Pip's tips for the signed-in student (lib/pip-tips.ts). Uses only what
// Pipline has already read: the same saved Unstop pages the Opportunities
// screen shows, joined events and client drafts.
export async function pipTipsFor(): Promise<Tip[]> {
  const viewer = await getViewer();
  if (!viewer) return [];
  const [{ student }, tracked, joined, leads, matches] = await Promise.all([getMatchProfile(), getTracked(), getJoined(), getLeads(), pipMatches().catch(() => [] as Match[])]);
  const items = tracked.sample ? [] : tracked.items;
  const events = joined.sample ? [] : joined.items;
  return pipTips({
    now: Date.now(),
    notify: viewer.student?.notify,
    student,
    matches,
    tracked: items.map((i) => i.ref),
    pitchesWaiting: leads.sample ? 0 : needsYou(leads.leads, items).filter((i) => i.kind === "pitch").length,
    joined: events.map((j) => ({ id: j.id, data: j.data, left: j.kit.requirements.filter((r) => !r.done).length, next: nextDate(j.kit.dates, j.data.deadline) })),
  });
}
