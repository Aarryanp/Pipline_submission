import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { mime, type Outgoing } from "./gmail-mime";

// Sending from the student's own Gmail (Settings > Connect Gmail).
//
// How it works, in short:
// 1. Connect: Google asks the student to allow "send email on your behalf"
//    and optionally allow message metadata for pitch reply alerts.
// 2. Google gives us a long-lived "refresh token". We lock it with
//    GMAIL_TOKEN_KEY and save it in gmail_accounts.
// 3. When the student presses Approve, we swap that token for a short
//    access pass and send the email through the Gmail API.
//
// Safety switch: unless GMAIL_LIVE is "on", every email goes to the
// student's own address with "[Test]" in the subject, so testing never
// writes to a real business by accident.

export const GMAIL_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.send"];
export const REPLY_SCOPE = "https://www.googleapis.com/auth/gmail.metadata";
export const DAILY_LIMIT = 15;

export function gmailConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && tokenKey());
}

export function gmailLive(): boolean {
  return process.env.GMAIL_LIVE === "on";
}

// The address Google sends the student back to. It must be listed exactly
// in Google Cloud > Clients > Authorized redirect URIs.
export function redirectUri(origin: string): string {
  return `${origin}/api/gmail/callback`;
}

export function consentUrl(origin: string, state: string, loginHint?: string | null, replies = false): string {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: (replies ? [...GMAIL_SCOPES, REPLY_SCOPE] : GMAIL_SCOPES).join(" "),
    access_type: "offline", // gives us the refresh token
    prompt: "consent", // always ask, so Google always sends a refresh token
    include_granted_scopes: "true",
    state,
  });
  if (loginHint) q.set("login_hint", loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

// Code from Google → tokens and the Gmail address they belong to.
export async function exchangeCode(code: string, origin: string): Promise<{ refreshToken: string; email: string; scope: string }> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(origin),
      grant_type: "authorization_code",
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error_description ?? j.error ?? `Google answered ${res.status}`);
  if (!j.refresh_token) throw new Error("Google didn't give a lasting sign-in. Remove Pipline at myaccount.google.com/permissions and connect again.");
  // The id_token came straight from Google over HTTPS, so its contents can be read as is.
  const payload = JSON.parse(Buffer.from(String(j.id_token ?? "").split(".")[1] ?? "", "base64url").toString() || "{}");
  if (!payload.email) throw new Error("Google didn't say which Gmail this is.");
  return { refreshToken: j.refresh_token, email: String(payload.email), scope: String(j.scope ?? "") };
}

export async function accessToken(refreshToken: string): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) {
    // invalid_grant: the student removed access, or (while the Google app is
    // in testing) the 7-day sign-in ran out. Connecting again fixes both.
    throw new GmailError(j.error === "invalid_grant" ? "Your Gmail connection ran out. Connect Gmail again in Settings." : "Google refused the Gmail sign-in.", j.error === "invalid_grant");
  }
  return j.access_token;
}

export class GmailError extends Error {
  constructor(message: string, readonly reconnect = false) {
    super(message);
  }
}

// ---- Saved connections ----------------------------------------------------

export async function getGmailAccount(studentId: string): Promise<{ email: string; refreshToken: string; replyAccess: boolean } | null> {
  const { data } = await createAdminClient().from("gmail_accounts").select("email, refresh_token").eq("student_id", studentId).maybeSingle();
  if (!data) return null;
  try {
    return { email: data.email, refreshToken: unlock(data.refresh_token), replyAccess: data.refresh_token.endsWith(".metadata") };
  } catch {
    return null; // locked with a different key: treat as not connected
  }
}

// For Settings: which Gmail is connected (no token needed).
export async function gmailConnection(studentId: string) {
  const { data } = await createAdminClient().from("gmail_accounts").select("email, refresh_token").eq("student_id", studentId).maybeSingle();
  return data ? { email: String(data.email), replyAccess: String(data.refresh_token).endsWith(".metadata") } : null;
}

export async function saveGmailAccount(studentId: string, email: string, refreshToken: string, replyAccess: boolean) {
  const { error } = await createAdminClient()
    .from("gmail_accounts")
    .upsert({ student_id: studentId, email, refresh_token: lock(refreshToken) + (replyAccess ? ".metadata" : ""), connected_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export async function removeGmailAccount(studentId: string) {
  const account = await getGmailAccount(studentId);
  if (account) {
    // Also tell Google, so Pipline leaves their list of connected apps.
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(account.refreshToken)}`, { method: "POST" }).catch(() => {});
  }
  await createAdminClient().from("gmail_accounts").delete().eq("student_id", studentId);
}

// ---- Sending ----------------------------------------------------------------


// threadId: send inside an existing conversation (follow-ups and answers).
export async function sendGmail(refreshToken: string, mail: Outgoing, threadId?: string | null): Promise<{ id: string; threadId: string }> {
  const token = await accessToken(refreshToken);
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: Buffer.from(mime(mail)).toString("base64url"), ...(threadId ? { threadId } : {}) }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new GmailError(j.error?.message ?? `Gmail answered ${res.status}`, res.status === 401 || res.status === 403);
  return { id: j.id, threadId: j.threadId };
}

// ---- Locking the token (AES-256-GCM, built into Node) ----------------------

function tokenKey(): Buffer | null {
  const raw = process.env.GMAIL_TOKEN_KEY;
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

function lock(text: string): string {
  const key = tokenKey();
  if (!key) throw new Error("GMAIL_TOKEN_KEY is missing or not 32 bytes.");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

// The optional fourth field records the granted metadata scope. Older send-only
// connections use the same three encrypted fields.
function unlock(saved: string): string {
  const key = tokenKey();
  if (!key) throw new Error("GMAIL_TOKEN_KEY is missing.");
  const [iv, tag, data] = saved.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString("utf8");
}
