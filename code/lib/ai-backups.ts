// Backup brains for every AI job (server only). Gemini stays the main model
// (lib/gemini.ts); when it's busy, over its small free limit (~20 calls per
// model a day) or down, the same job goes to these free services in turn.
// All three speak OpenAI's chat format, so plain fetch is enough (no library).
// Same approach as Handoff's lib/ai.ts, which has used Groq since 3 Dec.
//
// - Groq        GROQ_API_KEY        console.groq.com        GPT-OSS 120B, Llama 3.3 70B; Whisper for voice clips
// - Cerebras    CEREBRAS_API_KEY    cloud.cerebras.ai       GPT-OSS 120B
// - OpenRouter  OPENROUTER_API_KEY  openrouter.ai/keys      its free-models router; the only backup that reads PDFs
//
// Each one is skipped when its key isn't set. Model lists can be changed
// with GROQ_MODELS, CEREBRAS_MODELS and OPENROUTER_MODELS (comma-separated).

const env = (name: string) => process.env[name]?.trim() || undefined;

type Provider = { name: string; url: string; key: string; models: string; pdf?: boolean };
const PROVIDERS: Provider[] = [
  { name: "groq", url: "https://api.groq.com/openai/v1/chat/completions", key: "GROQ_API_KEY", models: "openai/gpt-oss-120b,llama-3.3-70b-versatile" },
  { name: "cerebras", url: "https://api.cerebras.ai/v1/chat/completions", key: "CEREBRAS_API_KEY", models: "gpt-oss-120b" },
  { name: "openrouter", url: "https://openrouter.ai/api/v1/chat/completions", key: "OPENROUTER_API_KEY", models: "openrouter/free", pdf: true },
];
const modelsOf = (p: Provider) => (env(`${p.name.toUpperCase()}_MODELS`) ?? p.models).split(",").map((m) => m.trim()).filter(Boolean);

export const hasBackupAI = () => PROVIDERS.some((p) => env(p.key));
export const hasPdfBackup = () => PROVIDERS.some((p) => p.pdf && env(p.key));

// Gemini writes schema types in capitals ("OBJECT"); standard JSON Schema
// (what these services read) wants small letters.
function standardSchema(s: unknown): unknown {
  if (Array.isArray(s)) return s.map(standardSchema);
  if (!s || typeof s !== "object") return s;
  return Object.fromEntries(
    Object.entries(s as Record<string, unknown>).map(([k, v]) => [k, k === "type" && typeof v === "string" ? v.toLowerCase() : standardSchema(v)]),
  );
}

export type BackupTry = { model: string; status: number | "timeout"; ms: number };

// Asks the backups, in order, for JSON in the given shape. Returns null when
// none could answer (no keys, all busy or down), so the caller can say so.
// files: only PDFs are sent, and only to a service that reads them.
export async function backupJson<T>(
  prompt: string,
  schema: object,
  opts: { temperature?: number; timeoutMs?: number; files?: { mimeType: string; data: string }[]; trace?: BackupTry[]; deadline?: number } = {},
): Promise<T | null> {
  const files = opts.files ?? [];
  if (files.some((f) => f.mimeType !== "application/pdf")) return null;
  const json = standardSchema(schema) as object;
  for (const p of PROVIDERS) {
    const key = env(p.key);
    if (!key || (files.length && !p.pdf)) continue;
    for (const model of modelsOf(p)) {
      const left = (opts.deadline ?? Infinity) - Date.now();
      if (left < 4_000) return null;
      // GPT-OSS follows a schema closely; other models get the shape in the instructions.
      const gptOss = /gpt-oss/.test(model);
      const started = Date.now();
      const res = await fetch(p.url, {
        method: "POST",
        signal: AbortSignal.timeout(Math.min(opts.timeoutMs ?? 25_000, left)),
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          temperature: opts.temperature ?? 0.4,
          messages: [
            { role: "system", content: gptOss ? "Answer only with JSON." : `Answer only with JSON in this shape:\n${JSON.stringify(json)}` },
            {
              role: "user",
              content: files.length
                ? [...files.map((f, i) => ({ type: "file", file: { filename: `file-${i + 1}.pdf`, file_data: `data:application/pdf;base64,${f.data}` } })), { type: "text", text: prompt }]
                : prompt,
            },
          ],
          response_format: gptOss ? { type: "json_schema", json_schema: { name: "answer", schema: json } } : { type: "json_object" },
          ...(gptOss ? { reasoning_effort: "low" } : {}),
          // OpenRouter's free PDF reader (turns the PDF into text first).
          ...(files.length ? { plugins: [{ id: "file-parser", pdf: { engine: "cloudflare-ai" } }] } : {}),
        }),
      }).catch(() => null);
      opts.trace?.push({ model: `${p.name}/${model}`, status: res?.status ?? "timeout", ms: Date.now() - started });
      if (!res?.ok) continue; // busy, limit reached or down: next model, then next service
      const body = await res.json().catch(() => null);
      const text = String(body?.choices?.[0]?.message?.content ?? "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
      try {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === "object") return parsed as T;
      } catch {}
    }
  }
  return null;
}

// Writes down a voice clip with Groq's Whisper model, for when Gemini (which
// normally listens) is out of breath. Null if it can't.
export async function backupHear(audio: { mimeType: string; data: string }): Promise<string | null> {
  const key = env("GROQ_API_KEY");
  if (!key) return null;
  const ext = /mp4|m4a|aac/.test(audio.mimeType) ? "m4a" : /ogg/.test(audio.mimeType) ? "ogg" : /wav/.test(audio.mimeType) ? "wav" : /mpeg|mp3/.test(audio.mimeType) ? "mp3" : "webm";
  const form = new FormData();
  form.append("file", new Blob([Buffer.from(audio.data, "base64")], { type: audio.mimeType }), `clip.${ext}`);
  form.append("model", env("GROQ_HEAR_MODEL") ?? "whisper-large-v3-turbo");
  form.append("response_format", "json");
  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    signal: AbortSignal.timeout(20_000),
    headers: { authorization: `Bearer ${key}` },
    body: form,
  }).catch(() => null);
  if (!res?.ok) return null;
  const body = await res.json().catch(() => null);
  return String(body?.text ?? "").trim() || null;
}
