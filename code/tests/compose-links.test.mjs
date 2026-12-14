import test from "node:test";
import assert from "node:assert/strict";
import { gmailComposeUrl, mailtoUrl } from "../lib/compose-links.ts";
import { BROAD, GROUPS, searchesFor, sectorsFor } from "../lib/business-types.ts";

const mail = { to: "owner@clinic.in", subject: "Your site & phones", body: "Hi Riya,\nIt takes 9 s to open.\n\nThanks,\nAarav" };

test("Gmail link opens a new email with everything filled in", () => {
  const u = new URL(gmailComposeUrl(mail));
  assert.equal(u.hostname, "mail.google.com");
  assert.equal(u.searchParams.get("view"), "cm");
  assert.equal(u.searchParams.get("to"), mail.to);
  assert.equal(u.searchParams.get("su"), mail.subject);
  assert.equal(u.searchParams.get("body"), mail.body);
});

test("mail app link keeps line breaks and the & in the subject", () => {
  const link = mailtoUrl(mail);
  assert.ok(link.startsWith("mailto:owner@clinic.in?subject="));
  assert.ok(link.includes("%0D%0A%0D%0AThanks"));
  assert.ok(!link.includes("+"));
  assert.equal(decodeURIComponent(link.split("subject=")[1].split("&")[0]), mail.subject);
});

test("All types comes first and mixes kinds, leaving out tech", () => {
  assert.equal(GROUPS[0], "All types");
  const s = searchesFor("All types");
  assert.deepEqual(s.slice(0, 3), [BROAD.Health.searches[0], BROAD["Food and stays"].searches[0], BROAD["Beauty and fitness"].searches[0]]);
  assert.ok(!s.includes("Tech startups"));
  assert.ok(sectorsFor("All types").includes("Cafes") && !sectorsFor("All types").includes("Tech startups"));
});
