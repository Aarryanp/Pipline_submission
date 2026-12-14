// Phone alerts (7 Dec): sends one alert to one phone or browser through its
// push service (Google, Apple or Mozilla run these; the browser picks).
// Server only. No extra library: Node's own crypto does the two jobs the
// web-push standard asks for:
// 1. Locks the message so only that phone can read it (RFC 8291).
// 2. Signs a short pass that proves the alert comes from Pipline (VAPID,
//    RFC 8292), using the keys in VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY.
import { createECDH, createPrivateKey, createSign, hkdfSync, randomBytes, createCipheriv } from "node:crypto";

export type PushSub = { endpoint: string; p256dh: string; auth: string };
export type PushMessage = { title: string; body: string; url: string; tag?: string };

const b64u = (b: Buffer | Uint8Array) => Buffer.from(b).toString("base64url");
const fromB64u = (s: string) => Buffer.from(s, "base64url");

export const vapidPublicKey = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
export const hasPush = () => Boolean(vapidPublicKey() && process.env.VAPID_PRIVATE_KEY);

// Who to contact about these alerts, as the push services ask for one.
function subject(): string {
  if (process.env.VAPID_SUBJECT) return process.env.VAPID_SUBJECT;
  if (process.env.NEXT_PUBLIC_PRIVACY_EMAIL) return `mailto:${process.env.NEXT_PUBLIC_PRIVACY_EMAIL}`;
  return process.env.NEXT_PUBLIC_SITE_URL || "https://pitch-proof.vercel.app";
}

// The signed pass (a JSON Web Token) for one push service, good for 12 hours.
export function vapidAuth(endpoint: string, pub = vapidPublicKey(), priv = process.env.VAPID_PRIVATE_KEY ?? "", now = Date.now()): string {
  const p = fromB64u(pub);
  const key = createPrivateKey({ key: { kty: "EC", crv: "P-256", d: priv, x: b64u(p.subarray(1, 33)), y: b64u(p.subarray(33, 65)) }, format: "jwk" });
  const head = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(Buffer.from(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject() })));
  const sig = createSign("SHA256").update(`${head}.${claims}`).sign({ key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${pub}`;
}

// Locks the message for one phone (aes128gcm, one record).
export function encrypt(sub: Pick<PushSub, "p256dh" | "auth">, text: string, salt = randomBytes(16)): Buffer {
  const ecdh = createECDH("prime256v1");
  const ours = ecdh.generateKeys();
  const theirs = fromB64u(sub.p256dh);
  const secret = ecdh.computeSecret(theirs);
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), theirs, ours]);
  const ikm = Buffer.from(hkdfSync("sha256", secret, fromB64u(sub.auth), info, 32));
  const cek = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(text, "utf8"), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([ours.length]), ours, body]);
}

// Sends one alert. "gone" means the phone turned alerts off or the app was
// removed, so the saved address should be deleted.
export async function sendPush(sub: PushSub, msg: PushMessage): Promise<"sent" | "gone" | "failed"> {
  if (!hasPush()) return "failed";
  try {
    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: vapidAuth(sub.endpoint),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(24 * 3600),
        Urgency: "normal",
      },
      body: new Uint8Array(encrypt(sub, JSON.stringify(msg))),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404 || res.status === 410) return "gone";
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
