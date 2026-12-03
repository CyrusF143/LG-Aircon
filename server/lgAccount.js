// The connected LG account for the private v2 API: encrypted storage in
// Supabase (table lg_v2_account), token reuse, refresh, automatic re-login
// with the saved credentials, and a cooldown after LG blocks us.
//
// Rules (agreed in docs/ac-solar-billing-plan.md):
// - Reuse the access token until it is about to expire, then refresh it.
// - Sign in again with the saved password only if the refresh fails, and at
//   most once every 30 minutes.
// - If LG blocks us (9006), don't call LG for 6 hours; "Retry now" clears it.
// - If LG rejects the password, stop and wait for the user to reconnect.

import * as defaultLg from './lgThinqV2.js';
import { LgError, AC_DEVICE_TYPE } from './lgThinqV2.js';
import { encrypt, decrypt, parseKey } from './secretBox.js';

export const COOLDOWN_MS = 6 * 60 * 60 * 1000;
export const MIN_LOGIN_INTERVAL_MS = 30 * 60 * 1000;
const TOKEN_EARLY_REFRESH_MS = 2 * 60 * 1000;

/** Account-level reasons LG can't be used right now. */
export class AccountError extends Error {
  constructor(kind, message, details = {}) {
    super(message);
    this.name = 'AccountError';
    this.kind = kind; // NOT_CONNECTED | NOT_OWNER | COOLDOWN | NEEDS_RECONNECT | LOGIN_RATE_LIMITED
    Object.assign(this, details);
  }
}

/** Public view of the account for the profile screen (never includes secrets). */
export function publicStatus(row, uid, now = new Date()) {
  if (!row) return { state: 'not_connected', isOwner: true };
  const isOwner = row.owner_uid === uid;
  const cooling = row.cooldown_until && new Date(row.cooldown_until) > now;
  const state = row.status === 'needs_reconnect' ? 'needs_reconnect' : cooling ? 'paused' : 'connected';
  return {
    state,
    isOwner,
    email: isOwner ? row.lg_email : undefined,
    deviceAlias: isOwner ? row.device_alias : undefined,
    cooldownUntil: cooling ? row.cooldown_until : null,
    lastError: isOwner ? row.last_error : undefined
  };
}

export function createLgAccount({ supabase, lg = defaultLg, now = () => new Date() }) {
  let tokenLock = null; // one token refresh / login at a time

  const key = () => parseKey(process.env.LG_CREDENTIALS_KEY);
  const country = () => {
    if (!process.env.LG_COUNTRY) throw new Error('Missing env var: LG_COUNTRY');
    return process.env.LG_COUNTRY;
  };

  async function load() {
    const { data, error } = await supabase.from('lg_v2_account').select('*').eq('id', 1).maybeSingle();
    if (error) throw new Error(`Supabase read failed: ${error.message}`);
    return data;
  }

  async function save(patch) {
    const { error } = await supabase.from('lg_v2_account')
      .update({ ...patch, updated_at: now().toISOString() }).eq('id', 1);
    if (error) throw new Error(`Supabase update failed: ${error.message}`);
  }

  const sessionFrom = (row, accessToken) => ({
    thinq2Uri: row.thinq2_uri, country: country(), clientId: row.client_id, accessToken, userNo: row.user_no
  });

  /** Record what an LG failure means for the account, then rethrow. */
  async function noteFailure(err) {
    if (err instanceof LgError && err.kind === 'BLOCKED') {
      await save({ cooldown_until: new Date(now().getTime() + COOLDOWN_MS).toISOString(), last_error: err.message });
    } else if (err instanceof LgError && err.kind === 'CREDENTIALS') {
      await save({ status: 'needs_reconnect', access_token_enc: null, last_error: err.message });
    } else if (err instanceof LgError) {
      await save({ last_error: err.message });
    }
    throw err;
  }

  async function fullLogin(row) {
    const last = row.last_login_at ? new Date(row.last_login_at).getTime() : 0;
    if (now().getTime() - last < MIN_LOGIN_INTERVAL_MS) {
      throw new AccountError('LOGIN_RATE_LIMITED', 'LG sign-in was tried less than 30 minutes ago');
    }
    await save({ last_login_at: now().toISOString() });
    const k = key();
    const s = await lg.loginWithPassword({
      email: row.lg_email, password: decrypt(row.password_enc, k), country: country(), clientId: row.client_id
    });
    const patch = {
      access_token_enc: encrypt(s.accessToken, k),
      refresh_token_enc: encrypt(s.refreshToken, k),
      token_expires_at: new Date(now().getTime() + s.expiresIn * 1000).toISOString(),
      oauth_base_url: s.oauthBaseUrl, thinq2_uri: s.thinq2Uri, user_no: s.userNo,
      status: 'connected', last_error: null
    };
    await save(patch);
    return { ...row, ...patch };
  }

  /** A row with a usable access token: reuse, refresh, or (last resort) sign in again. */
  async function freshTokenRow(row, { forceRefresh = false } = {}) {
    const k = key();
    const expires = row.token_expires_at ? new Date(row.token_expires_at).getTime() : 0;
    if (!forceRefresh && row.access_token_enc && expires - TOKEN_EARLY_REFRESH_MS > now().getTime()) return row;

    if (row.refresh_token_enc && row.oauth_base_url) {
      try {
        const t = await lg.refreshAccessToken({ oauthBaseUrl: row.oauth_base_url, refreshToken: decrypt(row.refresh_token_enc, k) });
        const patch = {
          access_token_enc: encrypt(t.accessToken, k),
          token_expires_at: new Date(now().getTime() + t.expiresIn * 1000).toISOString(),
          last_error: null
        };
        await save(patch);
        return { ...row, ...patch };
      } catch (err) {
        if (!(err instanceof LgError) || err.kind !== 'TOKEN') throw err;
        // Refresh token no longer accepted: fall through to a new sign-in.
      }
    }
    return fullLogin(row);
  }

  async function usableRow(uid) {
    const row = await load();
    if (!row) throw new AccountError('NOT_CONNECTED', 'No LG account connected');
    if (row.owner_uid !== uid) throw new AccountError('NOT_OWNER', 'The LG account belongs to another user');
    if (row.status === 'needs_reconnect') throw new AccountError('NEEDS_RECONNECT', 'Reconnect the LG account in your profile');
    if (row.cooldown_until && new Date(row.cooldown_until) > now()) {
      throw new AccountError('COOLDOWN', 'LG is paused after a block', { cooldownUntil: row.cooldown_until });
    }
    return row;
  }

  const withLock = async (fn) => {
    while (tokenLock) await tokenLock.catch(() => {});
    tokenLock = fn();
    try { return await tokenLock; } finally { tokenLock = null; }
  };

  return {
    /** Device the account reads energy for (null if not connected). */
    async deviceFor(uid) {
      const row = await load();
      return row && row.owner_uid === uid ? row.device_id : null;
    },

    async status(uid) {
      return publicStatus(await load(), uid, now());
    },

    /**
     * Run fn(session, row) against LG with a valid token. A rejected token is
     * refreshed (or the user signed in again) once and the call retried.
     */
    async withSession(uid, fn) {
      let row = await usableRow(uid);
      try {
        row = await withLock(() => freshTokenRow(row));
        try {
          return await fn(sessionFrom(row, decrypt(row.access_token_enc, key())), row);
        } catch (err) {
          if (!(err instanceof LgError) || err.kind !== 'TOKEN') throw err;
          row = await withLock(() => freshTokenRow(row, { forceRefresh: true }));
          return await fn(sessionFrom(row, decrypt(row.access_token_enc, key())), row);
        }
      } catch (err) {
        return noteFailure(err);
      }
    },

    /** Sign in with email/password (user action), save everything encrypted, find the AC. */
    async connect(uid, email, password) {
      const k = key();
      const existing = await load();
      if (existing && existing.owner_uid !== uid) {
        throw new AccountError('NOT_OWNER', 'An LG account is already connected by another user');
      }
      const clientId = existing?.client_id || lg.newClientId();
      const s = await lg.loginWithPassword({ email, password, country: country(), clientId });
      const session = { thinq2Uri: s.thinq2Uri, country: country(), clientId, accessToken: s.accessToken, userNo: s.userNo };
      await lg.registerClient(session);
      const ac = (await lg.listDevices(session)).find((d) => Number(d.deviceType) === AC_DEVICE_TYPE);
      if (!ac) throw new LgError('UNAVAILABLE', 'No air conditioner found on this LG account');

      const row = {
        id: 1, owner_uid: uid, lg_email: email, password_enc: encrypt(password, k), client_id: clientId,
        user_no: s.userNo, device_id: ac.deviceId, device_alias: ac.alias || 'Air Conditioner',
        thinq2_uri: s.thinq2Uri, oauth_base_url: s.oauthBaseUrl,
        access_token_enc: encrypt(s.accessToken, k), refresh_token_enc: encrypt(s.refreshToken, k),
        token_expires_at: new Date(now().getTime() + s.expiresIn * 1000).toISOString(),
        status: 'connected', last_login_at: now().toISOString(), cooldown_until: null, last_error: null,
        updated_at: now().toISOString()
      };
      const { error } = await supabase.from('lg_v2_account').upsert(row);
      if (error) throw new Error(`Supabase save failed: ${error.message}`);
      return publicStatus(row, uid, now());
    },

    async disconnect(uid) {
      const row = await load();
      if (!row) return publicStatus(null, uid);
      if (row.owner_uid !== uid) throw new AccountError('NOT_OWNER', 'The LG account belongs to another user');
      const { error } = await supabase.from('lg_v2_account').delete().eq('id', 1);
      if (error) throw new Error(`Supabase delete failed: ${error.message}`);
      return publicStatus(null, uid);
    },

    /** "Retry now": clear the cooldown and check LG answers. */
    async retry(uid) {
      const row = await load();
      if (!row) throw new AccountError('NOT_CONNECTED', 'No LG account connected');
      if (row.owner_uid !== uid) throw new AccountError('NOT_OWNER', 'The LG account belongs to another user');
      await save({ cooldown_until: null });
      try {
        await this.withSession(uid, (session) => lg.listDevices(session));
      } catch { /* status below shows the outcome */ }
      return publicStatus(await load(), uid, now());
    }
  };
}
