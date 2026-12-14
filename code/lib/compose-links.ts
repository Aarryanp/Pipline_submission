// "Open in Gmail" and "Open in mail app" (8 Dec). Anyone can send a drafted
// email from their own mail this way, without connecting Gmail to Pipline:
// the link opens a new email with To, Subject and the message filled in, and
// they press Send there. Plain links, so nothing goes through our server.

export type Compose = { to: string; subject: string; body: string };

// Gmail in the browser: a full-screen new email.
export function gmailComposeUrl({ to, subject, body }: Compose): string {
  const q = new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body });
  return `https://mail.google.com/mail/?${q.toString()}`;
}

// The phone's or computer's own mail app (the Gmail app on Android).
// Spaces as %20 and line breaks as %0D%0A, which every mail app reads.
export function mailtoUrl({ to, subject, body }: Compose): string {
  const enc = (v: string) => encodeURIComponent(v.replace(/\r?\n/g, "\r\n"));
  return `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?subject=${enc(subject)}&body=${enc(body)}`;
}
