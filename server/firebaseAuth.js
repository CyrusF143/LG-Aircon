// Verifies Firebase ID tokens (the browser's "who is signed in" proof) without
// firebase-admin or a service account: checks the RS256 signature against
// Google's published keys plus the issuer/audience/expiry claims Firebase
// documents. Needs only FIREBASE_PROJECT_ID.

import crypto from 'node:crypto';

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let jwksCache = { keys: new Map(), expiresAt: 0 };

async function getKey(kid) {
  if (Date.now() >= jwksCache.expiresAt || !jwksCache.keys.has(kid)) {
    const res = await fetch(JWKS_URL, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`Could not load Firebase keys: HTTP ${res.status}`);
    const { keys } = await res.json();
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1]) || 3600;
    jwksCache = {
      keys: new Map(keys.map((k) => [k.kid, crypto.createPublicKey({ key: k, format: 'jwk' })])),
      expiresAt: Date.now() + maxAge * 1000
    };
  }
  return jwksCache.keys.get(kid);
}

const decodePart = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

/** @returns {Promise<{uid: string, email?: string}>} or throws */
export async function verifyFirebaseIdToken(idToken, projectId) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const header = decodePart(parts[0]);
  const claims = decodePart(parts[1]);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Unexpected token algorithm');

  const key = await getKey(header.kid);
  if (!key) throw new Error('Unknown signing key');
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], 'base64url'));
  if (!ok) throw new Error('Bad signature');

  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== projectId) throw new Error('Wrong audience');
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('Wrong issuer');
  if (!(claims.exp > now) || !(claims.iat <= now + 300) || !(claims.auth_time <= now + 300)) throw new Error('Token expired');
  if (!claims.sub) throw new Error('No subject');
  return { uid: claims.sub, email: claims.email };
}

/** Express middleware: sets req.user = { uid, email } or answers 401. */
export function requireFirebaseUser() {
  return async (req, res, next) => {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!projectId) return res.status(500).json({ ok: false, error: 'Missing env var: FIREBASE_PROJECT_ID' });
    const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
    try {
      req.user = await verifyFirebaseIdToken(token, projectId);
      next();
    } catch {
      res.status(401).json({ ok: false, error: 'Sign in again' });
    }
  };
}
