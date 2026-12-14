import test from "node:test";
import assert from "node:assert/strict";
import { backupJson, hasBackupAI } from "../lib/ai-backups.ts";

const schema = { type: "OBJECT", properties: { reply: { type: "STRING" } }, required: ["reply"] };
function mockFetch(answers) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, body });
    const host = new URL(url).host;
    const a = answers[host] ?? { status: 503 };
    return new Response(JSON.stringify(a.status === 200 ? { choices: [{ message: { content: a.content } }] } : {}), { status: a.status });
  };
  return calls;
}

test("backup AI: no keys means no backup", async () => {
  delete process.env.GROQ_API_KEY; delete process.env.CEREBRAS_API_KEY; delete process.env.OPENROUTER_API_KEY;
  assert.equal(hasBackupAI(), false);
  assert.equal(await backupJson("hi", schema), null);
});

test("backup AI: Groq busy moves the job to Cerebras, with a standard schema", async () => {
  process.env.GROQ_API_KEY = "gsk_test"; process.env.CEREBRAS_API_KEY = "csk_test"; delete process.env.OPENROUTER_API_KEY;
  const calls = mockFetch({ "api.groq.com": { status: 429 }, "api.cerebras.ai": { status: 200, content: '{"reply":"hello"}' } });
  assert.deepEqual(await backupJson("hi", schema), { reply: "hello" });
  assert.deepEqual(calls.map((c) => new URL(c.url).host), ["api.groq.com", "api.groq.com", "api.cerebras.ai"]);
  assert.equal(calls[0].body.response_format.json_schema.schema.type, "object");
  assert.equal(calls[0].body.response_format.json_schema.schema.properties.reply.type, "string");
});

test("backup AI: PDFs go only to OpenRouter; voice clips aren't sent", async () => {
  process.env.OPENROUTER_API_KEY = "or_test";
  const calls = mockFetch({ "openrouter.ai": { status: 200, content: '{"reply":"read"}' } });
  const pdf = [{ mimeType: "application/pdf", data: "JVBERi0=" }];
  assert.deepEqual(await backupJson("read this", schema, { files: pdf }), { reply: "read" });
  assert.deepEqual(calls.map((c) => new URL(c.url).host), ["openrouter.ai"]);
  assert.equal(calls[0].body.messages[1].content[0].type, "file");
  assert.equal(await backupJson("listen", schema, { files: [{ mimeType: "audio/webm", data: "AA==" }] }), null);
});
