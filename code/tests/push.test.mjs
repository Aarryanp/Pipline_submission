import test from "node:test";
import assert from "node:assert/strict";
import { createECDH, createPublicKey, createVerify, randomBytes, createDecipheriv, hkdfSync } from "node:crypto";
import { pushPicks, pushText } from "../lib/push-pick.ts";
import { encrypt, vapidAuth } from "../lib/push.ts";

const tip = (id, kind) => ({ id, kind, title: `Title ${id}`, text: "Text", href: "/home", action: "Open" });

test("Phone alerts: at most 2 a day, most urgent first, skills stay in the app, nothing twice", () => {
  const tips = [tip("new:1", "new"), tip("skill:1", "skill"), tip("event:1", "event"), tip("draft:2", "draft"), tip("closing:1", "closing")];
  assert.deepEqual(pushPicks(tips, new Set()).map((t) => t.kind), ["draft", "closing"]);
  assert.deepEqual(pushPicks(tips, new Set(["draft:2", "closing:1"])).map((t) => t.id), ["event:1", "new:1"]);
  assert.deepEqual(pushPicks([tip("skill:1", "skill")], new Set()), []);
  const long = pushText({ ...tip("x", "new"), title: "A".repeat(100) });
  assert.ok(long.title.length <= 70 && long.url === "/home");
});

test("Phone alerts: the message only opens with the phone's key, and the pass is signed", () => {
  const phone = createECDH("prime256v1");
  phone.generateKeys();
  const auth = randomBytes(16);
  const body = encrypt({ p256dh: phone.getPublicKey().toString("base64url"), auth: auth.toString("base64url") }, "hello");
  // Unlock it the way a phone does (RFC 8291).
  const salt = body.subarray(0, 16), ours = body.subarray(21, 86), data = body.subarray(86);
  const ikm = hkdfSync("sha256", phone.computeSecret(ours), auth, Buffer.concat([Buffer.from("WebPush: info\0"), phone.getPublicKey(), ours]), 32);
  const key = hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12);
  const d = createDecipheriv("aes-128-gcm", Buffer.from(key), Buffer.from(nonce));
  d.setAuthTag(data.subarray(-16));
  const plain = Buffer.concat([d.update(data.subarray(0, -16)), d.final()]);
  assert.equal(plain.subarray(0, -1).toString(), "hello");

  const v = createECDH("prime256v1");
  v.generateKeys();
  const pub = v.getPublicKey().toString("base64url");
  const header = vapidAuth("https://web.push.apple.com/abc", pub, v.getPrivateKey().toString("base64url"));
  const [h, c, s] = /t=([^,]+)/.exec(header)[1].split(".");
  assert.equal(JSON.parse(Buffer.from(c, "base64url")).aud, "https://web.push.apple.com");
  const p = Buffer.from(pub, "base64url");
  const pk = createPublicKey({ key: { kty: "EC", crv: "P-256", x: p.subarray(1, 33).toString("base64url"), y: p.subarray(33).toString("base64url") }, format: "jwk" });
  assert.ok(createVerify("SHA256").update(`${h}.${c}`).verify({ key: pk, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")));
});
