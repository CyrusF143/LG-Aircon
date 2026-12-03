import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createLgAccount, COOLDOWN_MS, AccountError } from '../lgAccount.js';
import { LgError } from '../lgThinqV2.js';
import { encrypt, decrypt, parseKey } from '../secretBox.js';
import { createFakeSupabase } from './fakeSupabase.js';

process.env.LG_CREDENTIALS_KEY = crypto.randomBytes(32).toString('base64');
process.env.LG_COUNTRY = 'PH';
const key = parseKey(process.env.LG_CREDENTIALS_KEY);
const T0 = new Date('2026-12-03T12:00:00Z');

function fakeLg(overrides = {}) {
  const calls = { login: 0, refresh: 0 };
  return {
    calls,
    newClientId: () => 'client-1',
    async loginWithPassword({ password }) {
      calls.login++;
      if (password !== 'right') throw new LgError('CREDENTIALS', 'LG sign-in rejected');
      return { accessToken: `access-${calls.login}`, refreshToken: 'refresh-1', expiresIn: 3600,
        oauthBaseUrl: 'https://oauth/', thinq2Uri: 'https://thinq2/', userNo: 'user-1' };
    },
    async refreshAccessToken() { calls.refresh++; return { accessToken: `refreshed-${calls.refresh}`, expiresIn: 3600 }; },
    async registerClient() {},
    async listDevices() { return [{ deviceId: 'tv', deviceType: 201 }, { deviceId: 'v2-ac', deviceType: 401, alias: 'Air Conditioner' }]; },
    ...overrides
  };
}

async function connected(lg, now = () => T0) {
  const supabase = createFakeSupabase();
  const account = createLgAccount({ supabase, lg, now });
  await account.connect('owner', 'me@example.com', 'right');
  return { supabase, account, row: () => supabase.tables.lg_v2_account[0] };
}

test('secretBox round-trips and output does not contain the plaintext', () => {
  const box = encrypt('right', key);
  assert.ok(!box.includes('right'));
  assert.equal(decrypt(box, key), 'right');
});

test('connect: password and tokens are stored encrypted; AC is found', async () => {
  const lg = fakeLg();
  const { row } = await connected(lg);
  const r = row();
  assert.equal(r.device_id, 'v2-ac');
  assert.equal(r.status, 'connected');
  assert.ok(!JSON.stringify(r).includes('"right"'), 'no plaintext password');
  assert.ok(!JSON.stringify(r).includes('access-1'), 'no plaintext token');
  assert.equal(decrypt(r.password_enc, key), 'right');
});

test('connect with a wrong password stores nothing', async () => {
  const supabase = createFakeSupabase();
  const account = createLgAccount({ supabase, lg: fakeLg(), now: () => T0 });
  await assert.rejects(account.connect('owner', 'me@example.com', 'wrong'), (e) => e.kind === 'CREDENTIALS');
  assert.equal((supabase.tables.lg_v2_account || []).length, 0);
});

test('a valid token is reused: no refresh, no sign-in', async () => {
  const lg = fakeLg();
  const { account } = await connected(lg);
  const tokens = [];
  await account.withSession('owner', async (s) => tokens.push(s.accessToken));
  await account.withSession('owner', async (s) => tokens.push(s.accessToken));
  assert.deepEqual(tokens, ['access-1', 'access-1']);
  assert.equal(lg.calls.refresh, 0);
  assert.equal(lg.calls.login, 1); // only the connect
});

test('an expired token is refreshed without signing in again', async () => {
  const lg = fakeLg();
  let now = T0;
  const { account } = await connected(lg, () => now);
  now = new Date(T0.getTime() + 2 * 3600 * 1000);
  const token = await account.withSession('owner', async (s) => s.accessToken);
  assert.equal(token, 'refreshed-1');
  assert.equal(lg.calls.login, 1);
});

test('refresh rejected -> signs in again with the saved password', async () => {
  const lg = fakeLg({ async refreshAccessToken() { throw new LgError('TOKEN', 'refresh rejected'); } });
  let now = T0;
  const { account } = await connected(lg, () => now);
  now = new Date(T0.getTime() + 2 * 3600 * 1000);
  const token = await account.withSession('owner', async (s) => s.accessToken);
  assert.equal(token, 'access-2');
  assert.equal(lg.calls.login, 2);
});

test('automatic sign-in happens at most once every 30 minutes', async () => {
  const lg = fakeLg({ async refreshAccessToken() { throw new LgError('TOKEN', 'refresh rejected'); } });
  const realLogin = lg.loginWithPassword;
  lg.loginWithPassword = async (args) => ({ ...(await realLogin(args)), expiresIn: 60 }); // tokens always stale
  let now = T0;
  const { account } = await connected(lg, () => now);

  now = new Date(T0.getTime() + 10 * 60 * 1000); // 10 min after the last sign-in
  await assert.rejects(account.withSession('owner', async () => {}), (e) => e instanceof AccountError && e.kind === 'LOGIN_RATE_LIMITED');
  assert.equal(lg.calls.login, 1);

  now = new Date(T0.getTime() + 31 * 60 * 1000); // 31 min -> allowed
  await account.withSession('owner', async () => {});
  assert.equal(lg.calls.login, 2);
});

test('a token rejected mid-call is refreshed once and the call retried', async () => {
  const lg = fakeLg();
  const { account } = await connected(lg);
  let attempts = 0;
  const out = await account.withSession('owner', async (s) => {
    attempts++;
    if (attempts === 1) throw new LgError('TOKEN', 'expired');
    return s.accessToken;
  });
  assert.equal(out, 'refreshed-1');
  assert.equal(attempts, 2);
});

test('BLOCKED -> 6 h cooldown, LG not called during it, Retry clears it', async () => {
  const lg = fakeLg();
  let now = T0;
  const { account, row } = await connected(lg, () => now);
  await assert.rejects(account.withSession('owner', async () => { throw new LgError('BLOCKED', '9006'); }), (e) => e.kind === 'BLOCKED');
  assert.equal(new Date(row().cooldown_until).getTime(), T0.getTime() + COOLDOWN_MS);
  assert.equal((await account.status('owner')).state, 'paused');

  let called = false;
  await assert.rejects(account.withSession('owner', async () => { called = true; }), (e) => e.kind === 'COOLDOWN');
  assert.equal(called, false);

  const st = await account.retry('owner');
  assert.equal(st.state, 'connected');
  assert.equal(row().cooldown_until, null);
});

test('password rejected on automatic re-login -> needs reconnect, no more attempts', async () => {
  let pw = 'right';
  const lg = fakeLg({ async refreshAccessToken() { throw new LgError('TOKEN', 'refresh rejected'); } });
  const realLogin = lg.loginWithPassword;
  lg.loginWithPassword = (args) => realLogin({ ...args, password: pw });
  let now = T0;
  const { account } = await connected(lg, () => now);
  pw = 'changed-on-lg';
  now = new Date(T0.getTime() + 2 * 3600 * 1000);
  await assert.rejects(account.withSession('owner', async () => {}), (e) => e.kind === 'CREDENTIALS');
  assert.equal((await account.status('owner')).state, 'needs_reconnect');
  await assert.rejects(account.withSession('owner', async () => {}), (e) => e.kind === 'NEEDS_RECONNECT');
});

test('another Firebase user cannot use, take over or disconnect the account', async () => {
  const { account } = await connected(fakeLg());
  await assert.rejects(account.withSession('intruder', async () => {}), (e) => e.kind === 'NOT_OWNER');
  await assert.rejects(account.connect('intruder', 'x@example.com', 'right'), (e) => e.kind === 'NOT_OWNER');
  await assert.rejects(account.disconnect('intruder'), (e) => e.kind === 'NOT_OWNER');
  const st = await account.status('intruder');
  assert.equal(st.email, undefined);
});

test('disconnect removes everything', async () => {
  const { account, supabase } = await connected(fakeLg());
  await account.disconnect('owner');
  assert.equal(supabase.tables.lg_v2_account.length, 0);
  assert.equal((await account.status('owner')).state, 'not_connected');
});
