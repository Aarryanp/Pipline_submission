// All model calls go through here (server only). Gemini answers first; when
// it's busy, over its free limit or down, the same job goes to the backup
// services in lib/ai-backups.ts (Groq, Cerebras, OpenRouter).
// askJson sends a prompt and asks Gemini to answer in a fixed JSON shape,
// so the code can check the answer instead of parsing free text.
// Model: GEMINI_MODEL if set, else "gemini-flash-latest", Google's name for
// its current Flash model. (A fixed name like gemini-2.5-flash stopped working
// for new keys by 25 Nov 2026, so the default follows Google's latest.)

import { backupJson, hasBackupAI, hasPdfBackup } from "@/lib/ai-backups";

export const geminiModel = () => process.env.GEMINI_MODEL || "gemini-flash-latest";

// If that model is busy, the next one in this list is tried.
const backups = ["gemini-flash-lite-latest", "gemini-3.5-flash"];

const lowOnly = new Set<string>(); // models that said no to "minimal" thinking

export function hasGemini(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

// True when any AI can answer (Gemini or a backup). Screens use this to
// decide whether AI features are on.
export function hasAI(): boolean {
  return hasGemini() || hasBackupAI();
}

// When Gemini says "busy / over the limit" after trying every model, this
// server skips it for a few minutes and goes straight to the backups, so
// students don't wait through the same refusals on every click.
let geminiRestUntil = 0;

// opts.backupFirst: ask the backups first (fast, big free limits) and keep
// Gemini's small allowance for jobs that need it. Used for Pip's typed chat.
export async function askJson<T>(
  prompt: string,
  schema: object,
  opts: { temperature?: number; files?: { mimeType: string; data: string }[]; trace?: GeminiTry[]; timeoutMs?: number; backupFirst?: boolean } = {},
): Promise<T> {
  const start = Date.now();
  const withFiles = Boolean(opts.files?.length);
  const backupFits = withFiles ? opts.files!.every((f) => f.mimeType === "application/pdf") && hasPdfBackup() : hasBackupAI();
  const backup = () => backupJson<T>(prompt, schema, { ...opts, deadline: Math.max(start + 55_000, Date.now() + (opts.timeoutMs ?? 20_000)) });
  if (opts.backupFirst && backupFits) {
    const out = await backup();
    if (out) return out;
  }
  let error: unknown = new Error("AI is switched off right now (no GEMINI_API_KEY or backup key).");
  if (hasGemini() && Date.now() >= geminiRestUntil) {
    try {
      return await askGemini<T>(prompt, schema, opts, backupFits);
    } catch (e) {
      error = e;
      if (backupFits && /busy|free limit|in time/i.test(e instanceof Error ? e.message : "")) geminiRestUntil = Date.now() + 3 * 60_000;
    }
  } else if (hasGemini()) {
    error = new Error("Gemini is busy or over its free limit right now. Try again in a minute.");
  }
  if (backupFits && !opts.backupFirst) {
    const out = await backup();
    if (out) return out;
  }
  throw error;
}

// opts.files: documents for Gemini to read with the prompt, such as a resume
// PDF (base64). Gemini reads PDFs itself, so no PDF library is needed.
// opts.trace: if given, each try is added to it (model, answer code, time),
// so a slow step can show where its time went.
export type GeminiTry = { model: string; status: number | "timeout"; ms: number };
// hasBackup: a backup can take over, so Gemini gets less time and one round
// of tries (the backups answer within the same server call instead).
async function askGemini<T>(
  prompt: string,
  schema: object,
  opts: { temperature?: number; files?: { mimeType: string; data: string }[]; trace?: GeminiTry[]; timeoutMs?: number },
  hasBackup: boolean,
): Promise<T> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  // Thinking as little as each model allows: these are short, rule-checked
  // texts, and full thinking made each email take 20–50 seconds. Models that
  // refuse "minimal" are remembered and asked for "low" instead.
  const post = async (model: string, thinkingLevel: string) => {
    const started = Date.now();
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [...(opts.files ?? []).map((f) => ({ inlineData: { mimeType: f.mimeType, data: f.data } })), { text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: schema,
          temperature: opts.temperature ?? 0.4,
          thinkingConfig: { thinkingLevel },
        },
      }),
      signal: AbortSignal.timeout(Math.max(5_000, Math.min(opts.timeoutMs ?? (opts.files?.length ? 25_000 : 30_000), deadline - Date.now()))),
    }).catch(() => null); // a timeout or network error counts as "busy"
    opts.trace?.push({ model, status: res?.status ?? "timeout", ms: Date.now() - started });
    return res;
  };
  const send = async (model: string) => {
    if (!lowOnly.has(model)) {
      const res = await post(model, "minimal");
      if (res?.status !== 400) return res;
      const err = await res.clone().json().catch(() => ({}));
      if (!/thinking/i.test(err?.error?.message ?? "")) return res;
      lowOnly.add(model);
    }
    return post(model, "low");
  };

  // Busy (429/503/timeout) or retired (404)? Try the next model. After going
  // through the list once, wait a few seconds and go through it again, since
  // "busy" on the free plan usually clears within a minute.
  // Reading a file (a resume PDF) has to finish inside one 60-second server
  // call, so it gets about 50 seconds in all and no second round.
  // Reading a file starts with the Lite model: copying a resume into fields
  // needs no deep thinking, and on 5 Dec the main model took over 40 seconds
  // on a one-page PDF while Lite took a few. Each try gets 25 seconds.
  // timeoutMs: one try may take this long (long briefs and checks need about a minute).
  const deadline = Date.now() + (hasBackup
    ? Math.max(30_000, (opts.timeoutMs ?? 0) + 10_000)
    : opts.files?.length ? Math.max(50_000, (opts.timeoutMs ?? 0) + 10_000) : 10 * 60_000);
  const order = opts.files?.length ? ["gemini-flash-lite-latest", geminiModel(), ...backups] : [geminiModel(), ...backups];
  const models = order.filter((m, i) => order.indexOf(m) === i);
  const retired = new Set<string>();
  let res: Response | null = null;
  outer: for (const pause of opts.files?.length || hasBackup ? [0] : [0, 5000]) {
    if (pause) await new Promise((r) => setTimeout(r, pause));
    for (const model of models) {
      if (retired.has(model)) continue;
      if (Date.now() > deadline - 5_000) break outer;
      res = await send(model);
      if (res && ![404, 429, 503].includes(res.status)) break outer;
      if (res?.status === 404) retired.add(model);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  if (!res) throw new Error("Gemini didn't answer in time. Try again in a minute.");
  const json = await res.json().catch(() => ({}));
  if ([429, 503].includes(res.status)) throw new Error("Gemini is busy or over its free limit right now. Try again in a minute.");
  if (!res.ok) throw new Error(`Gemini: ${json?.error?.message ?? res.status}`);
  const text: string | undefined = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new Error("Gemini gave an empty answer");
  return JSON.parse(text) as T;
}
