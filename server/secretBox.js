// AES-256-GCM encryption for secrets stored in Supabase (LG password, tokens).
// The key (LG_CREDENTIALS_KEY: 32 random bytes, base64) lives only in the
// server environment, so the database alone never reveals the plaintext.
// Changing the key makes stored values unreadable: the user reconnects once.

import crypto from 'node:crypto';

const VERSION = 'v1';

export function parseKey(base64Key) {
  const key = Buffer.from(String(base64Key || ''), 'base64');
  if (key.length !== 32) throw new Error('LG_CREDENTIALS_KEY must be 32 bytes, base64-encoded');
  return key;
}

/** @returns {string} "v1.<iv>.<tag>.<ciphertext>" (base64url parts) */
export function encrypt(plaintext, key) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), data].map((p) => (typeof p === 'string' ? p : p.toString('base64url'))).join('.');
}

export function decrypt(box, key) {
  const [version, iv, tag, data] = String(box).split('.');
  if (version !== VERSION || !iv || !tag || data === undefined) throw new Error('Unreadable encrypted value');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
}
