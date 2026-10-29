// ── GLOW-UP 612 · Web Push for the phone site ───────────────────────────────
// Sends a notification to a phone that turned alerts on (web/sw.js shows it).
// WebCrypto only, so it runs in the Cloudflare Worker with nothing to install:
//   · VAPID (RFC 8292): an ES256 JWT that proves the push came from this site.
//     The key pair is made on first use and kept in KV, so setup has no step.
//   · Payload encryption (RFC 8291, "aes128gcm"): the push service relays only
//     ciphertext; the phone decrypts it with the keys it made when subscribing.

const enc = new TextEncoder();

export function b64urlToBytes(s) {
  const b64 = String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function bytesToB64url(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

/** The site's VAPID key pair: { publicKey (b64url, 65-byte point), privateJwk }. Made once, kept in KV. */
export async function vapidKeys(kv) {
  const have = await kv.get('push_vapid', 'json');
  if (have && have.publicKey && have.privateJwk) return have;
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const keys = { publicKey: bytesToB64url(pub), privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey), made: Date.now() };
  await kv.put('push_vapid', JSON.stringify(keys));
  return keys;
}

/** RFC 8292: `Authorization: vapid t=<jwt>, k=<public key>` for one push service origin. */
export async function vapidHeader(endpoint, keys, subject) {
  const aud = new URL(endpoint).origin;
  const head = bytesToB64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = bytesToB64url(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const priv = await crypto.subtle.importKey('jwk', keys.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  // WebCrypto signs ECDSA as raw r||s (64 bytes), which is what ES256 wants.
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, enc.encode(`${head}.${body}`)));
  return `vapid t=${head}.${body}.${bytesToB64url(sig)}, k=${keys.publicKey}`;
}

/**
 * RFC 8291 aes128gcm body for one subscription. `fixed` (tests only) pins the
 * salt and the sender's ECDH key pair so the RFC's worked example can be checked.
 */
export async function encryptPayload(plaintext, p256dhB64, authB64, fixed) {
  const uaPublic = b64urlToBytes(p256dhB64);
  const auth = b64urlToBytes(authB64);
  const salt = fixed?.salt ? b64urlToBytes(fixed.salt) : crypto.getRandomValues(new Uint8Array(16));
  const asPair = fixed?.asPair || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', asPair.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPair.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const data = typeof plaintext === 'string' ? enc.encode(plaintext) : plaintext;
  const padded = concat(data, new Uint8Array([2])); // one record, so the last-record delimiter
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, padded));
  const rs = new Uint8Array([0, 0, 16, 0]); // record size 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, ct);
}

/** Sends one notification. Returns the push service's HTTP status (201 = queued; 404/410 = gone). */
export async function sendPush(sub, message, keys, subject) {
  const body = await encryptPayload(JSON.stringify(message), sub.keys.p256dh, sub.keys.auth);
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(sub.endpoint, keys, subject),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(6 * 3600), // an alert older than 6 hours isn't worth a buzz
      Urgency: 'high',
    },
    body,
  });
  return r.status;
}
