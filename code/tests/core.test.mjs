// The small tests on the core flow (the three our plan required).
// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { qualityGate } from "../lib/agent/gate.ts";
import { canSend, checkEmail, emailPasses } from "../lib/pitch-rules.ts";
import { needsNewSite } from "../lib/skill-packs/types.ts";

const goodEmail = `Hi Dr. Sharma,

I'm Aarryan, a second-year computer science student in Nagpur. I found your clinic while looking for physiotherapists in Dharampeth.

I opened your website on my phone, and it took about 9 seconds to show. Most people on phones leave after 3, so some patients may give up before they see your number.

I made a faster version so you can see the difference:
https://pitch-proof.vercel.app/p/sharma-clinic-ab12c

Want me to put it live for you? It keeps your current look.

If it's not for you, just reply "no" and I won't write again.

Thanks,
Aarryan Parakh`;

test("quality gate rejects a site with no hard-evidence problem", () => {
  const soft = [{ problem: "Looks dated", evidence: "The colours feel old", hard: false }];
  assert.equal(qualityGate(soft, { checked: true }).passed, false);
  assert.equal(qualityGate([], { checked: true }).passed, false);
  assert.equal(qualityGate([{ problem: "Slow on phones", evidence: "Mobile speed score 23/100", hard: true }], { checked: false }).passed, false);
  assert.equal(qualityGate([{ problem: "Slow on phones", evidence: "Mobile speed score 23/100", hard: true }], { checked: true }).passed, true);
});

test("email draft passes the banned-phrase check and length limit", () => {
  assert.equal(emailPasses(goodEmail), true, JSON.stringify(checkEmail(goodEmail)));
  const banned = goodEmail.replace("I made a faster version", "I hope this email finds you well. I made a seamless version");
  assert.equal(emailPasses(banned), false);
  assert.equal(emailPasses("Hi, short one https://x.y reply no"), false);
});

test("a pitch can't be sent without approval", () => {
  assert.equal(canSend({ status: "draft", approved_at: null, email_body: goodEmail }), false);
  assert.equal(canSend({ status: "approved", approved_at: null, email_body: goodEmail }), false);
  assert.equal(canSend({ status: "approved", approved_at: "2026-11-22T10:00:00Z", email_body: "too short" }), false);
  assert.equal(canSend({ status: "approved", approved_at: "2026-11-22T10:00:00Z", email_body: goodEmail }), true);
});

test("a new website is made only when the business has no working one", () => {
  const slow = { problem: "Slow on phones", evidence: "Mobile speed score 31/100", source: "PageSpeed", hard: true };
  const noWhatsApp = { problem: "No WhatsApp button", evidence: "No WhatsApp link, but people can call or book", source: "Olostep", hard: false };
  assert.equal(needsNewSite([slow, noWhatsApp]), false);
  assert.equal(qualityGate([noWhatsApp], { checked: true }).passed, false); // reachable site with no WhatsApp: no pitch
  assert.equal(needsNewSite([{ problem: "Your website doesn't open", evidence: "x did not load", source: "Website check", hard: true }]), true);
  assert.equal(needsNewSite([{ problem: "Your website address shows a “domain for sale” page", evidence: "parked", source: "Olostep", hard: true }]), true);
});


test("a slow-site email needs no link, but two links still fail", () => {
  const noLink = goodEmail.replace(/I made a faster version[^\n]*\n[^\n]*\n/, "I can make your current site fast without changing how it looks.\n");
  assert.equal(emailPasses(noLink), true, JSON.stringify(checkEmail(noLink)));
  assert.equal(emailPasses(`${goodEmail} https://b.example`), false);
});
