// Connect Gmail: the email we hand to Gmail is built correctly.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mime } from "../lib/gmail-mime.ts";

test("the email has the right headers and the body survives", () => {
  const raw = mime({ fromName: "Aarav Shah", fromEmail: "aarav@example.com", to: "clinic@example.com", subject: "Your site on phones", body: "Hi,\nIt takes 9.1 s.\n\nAarav" });
  const [head, body] = raw.split("\r\n\r\n");
  assert.match(head, /^From: Aarav Shah <aarav@example.com>\r\nTo: clinic@example.com\r\nSubject: Your site on phones\r\n/);
  assert.equal(Buffer.from(body.replace(/\r\n/g, ""), "base64").toString(), "Hi,\r\nIt takes 9.1 s.\r\n\r\nAarav");
});

test("line breaks in a header can't add a hidden recipient", () => {
  const raw = mime({ fromName: null, fromEmail: "a@example.com", to: "b@example.com\r\nBcc: x@example.com", subject: "Hi\nBcc: y@example.com", body: "x" });
  const head = raw.split("\r\n\r\n")[0];
  assert.equal(head.split("\r\n").filter((l) => l.startsWith("Bcc")).length, 0);
});

test("names and subjects in other languages are encoded", () => {
  const head = mime({ fromName: "आरव", fromEmail: "a@example.com", to: "b@example.com", subject: "नमस्ते", body: "x" }).split("\r\n\r\n")[0];
  assert.match(head, /From: =\?UTF-8\?B\?.+\?= <a@example.com>/);
  assert.match(head, /Subject: =\?UTF-8\?B\?.+\?=/);
});

import { incomingReplies } from "../lib/gmail-replies.ts";

test("reply alerts only count incoming messages after the tracked pitch", () => {
  const message = (id, time, labelIds, headers = []) => ({ id, internalDate: String(time), labelIds, payload: { headers } });
  const sent = message("pitch", 20, ["SENT"], [{ name: "To", value: "Clinic <hello@example.com>" }]);
  const thread = [sent, message("earlier", 10, ["INBOX"]), message("reply", 30, ["INBOX"]), message("followup", 40, ["SENT"]),
    message("draft", 50, ["DRAFT"]), message("automatic", 60, [], [{ name: "Auto-Submitted", value: "auto-replied" }])];
  assert.deepEqual(incomingReplies(thread, "pitch", "me@example.com").map(m => m.id), ["reply"]);
  assert.deepEqual(incomingReplies(thread, "missing", "me@example.com"), []);
  assert.deepEqual(incomingReplies(thread, "pitch", "HELLO@example.com"), []);
});
