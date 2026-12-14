// Makes the key pair for phone alerts (VAPID). Run once:
//   node scripts/make-push-keys.mjs
// Put both lines in Vercel > Settings > Environment Variables (Production).
// Keep the private one secret. Changing the pair later turns everyone's alerts off.
import { createECDH } from "node:crypto";

const ecdh = createECDH("prime256v1");
ecdh.generateKeys();
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${ecdh.getPublicKey().toString("base64url")}`);
console.log(`VAPID_PRIVATE_KEY=${ecdh.getPrivateKey().toString("base64url")}`);
