// Builds the email Gmail sends: plain text, UTF-8, with names and subjects
// in any language. Kept apart from lib/gmail.ts so the tests can check it.

// inReplyTo: the Message-ID of the email this answers, so it lands in the
// same conversation in their inbox (follow-ups and answers, 7 Dec).
export type Outgoing = { fromName: string | null; fromEmail: string; to: string; subject: string; body: string; inReplyTo?: string | null };

// A plain-text email in the format Gmail expects.
export function mime({ fromName, fromEmail, to, subject, body, inReplyTo }: Outgoing): string {
  const word = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`);
  const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
  const from = fromName ? `${word(clean(fromName).replace(/"/g, ""))} <${clean(fromEmail)}>` : clean(fromEmail);
  return [
    `From: ${from}`,
    `To: ${clean(to)}`,
    `Subject: ${word(clean(subject))}`,
    ...(inReplyTo ? [`In-Reply-To: ${clean(inReplyTo)}`, `References: ${clean(inReplyTo)}`] : []),
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(body.replace(/\r?\n/g, "\r\n")).toString("base64").replace(/.{76}/g, "$&\r\n"),
  ].join("\r\n");
}
