// LG ThinQ private ("v2") API client — the same API the LG ThinQ Android app
// (5.2.x) uses. Undocumented: see docs/ac-solar-billing-plan.md for how it was
// found and the risks. This module only talks to LG; storing tokens, reuse,
// cooldowns and locking live in lgAccount.js.
//
// The constants below are the app's own public identifiers (shipped inside
// every copy of the app and used by open-source ThinQ integrations), not
// secrets of this project.

import crypto from 'node:crypto';

const GATEWAY_URL = 'https://route.lgthinq.com:46030/v1/service/application/gateway-uri';
const EMP_AUTHORIZE_URL = 'https://emp-oauth.lgecloud.com/emp/oauth2/authorize/empsession';
const API_KEY = 'VGhpblEyLjAgU0VSVklDRQ==';
const CLIENT_APP_KEY = 'LGAO221A02';
const APPLICATION_KEY = '6V1V8H2BN5P9ZQGOI5DAQ92YZBDO3EK9';
const OAUTH_SECRET_KEY = 'c053c2a6ddeb7ad97cb0eed0dcb31cf8';
const OAUTH_CLIENT_KEY = 'LGAO722A02';
const EMP_REDIRECT = 'lgaccount.lgsmartthinq:/';
const USER_AGENT = 'okhttp/4.12.0';
const TIMEOUT_MS = 15000;
export const AC_DEVICE_TYPE = 401;

/**
 * Error kinds callers act on:
 *  BLOCKED      LG refused this client ("9006"/"9012 please use the official API") -> cooldown
 *  CREDENTIALS  LG rejected the email/password -> user must reconnect
 *  TOKEN        access/refresh token not accepted -> refresh or log in again
 *  UNAVAILABLE  network error, timeout, 5xx or unexpected answer -> fall back for now
 */
export class LgError extends Error {
  constructor(kind, message, details = {}) {
    super(message);
    this.name = 'LgError';
    this.kind = kind;
    Object.assign(this, details);
  }
}

const BLOCKED_CODES = new Set(['9006', '9012']);
const TOKEN_CODES = new Set(['0102']);
const CREDENTIAL_CODES = new Set(['0110']);

/** A new per-install client id, generated the way the app does (SHA-256 of a random UUID). */
export function newClientId() {
  return crypto.createHash('sha256').update(crypto.randomUUID()).digest('hex');
}

const messageId = () => crypto.randomBytes(16).toString('base64url').slice(0, 22);
const hmac = (message, key) => crypto.createHmac('sha1', key).update(message).digest('base64');
const lgDate = () => new Date().toUTCString().replace('GMT', '+0000');
const withSlash = (u) => (u.endsWith('/') ? u : `${u}/`);
const languageFor = (country) => `en-${country}`;

/** Headers the app sends on every v2 call (mirrors CommonHeader.builder in the app). */
function appHeaders({ country, clientId, accessToken, userNo }) {
  const h = {
    'content-type': 'application/json;charset=UTF-8',
    accept: 'application/json',
    'x-api-key': API_KEY,
    'x-thinq-app-ver': '5.2.1600',
    'x-thinq-app-type': 'NUTS',
    'x-thinq-app-level': 'PRD',
    'x-thinq-app-os': 'ANDROID',
    'x-service-code': 'SVC202',
    'x-country-code': country,
    'x-language-code': languageFor(country),
    'x-service-phase': 'OP',
    'x-client-id': clientId,
    'x-message-id': messageId(),
    'x-origin': 'app-native',
    'x-thinq-app-logintype': 'LGE',
    'x-model-name': 'INFINIX/Infinix X6711',
    'x-os-version': 'AOS/14',
    'x-app-version': 'LG ThinQ/5.2.16231',
    'x-device-type': '601',
    'user-agent': USER_AGENT
  };
  if (accessToken) h['x-emp-token'] = accessToken;
  if (userNo) h['x-user-no'] = userNo;
  return h;
}

async function call(url, { method = 'GET', headers = {}, body } = {}) {
  let res;
  try {
    res = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    throw new LgError('UNAVAILABLE', `LG request failed: ${err.name === 'TimeoutError' ? 'timed out' : err.message}`);
  }
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* HTML error pages etc. */ }
  return { res, json, text };
}

/** Turn a v2 (thinq2) response into its `result`, or throw a classified LgError. */
function v2Result({ res, json, text }, what) {
  const code = json?.resultCode != null ? String(json.resultCode) : null;
  if (res.ok && code === '0000') return json.result;
  if (code && BLOCKED_CODES.has(code)) throw new LgError('BLOCKED', `LG blocked the request (${code})`, { code });
  if (code && TOKEN_CODES.has(code)) throw new LgError('TOKEN', `LG token not accepted (${code})`, { code });
  if (code && CREDENTIAL_CODES.has(code)) throw new LgError('CREDENTIALS', `LG rejected the credentials (${code})`, { code });
  if (res.status === 401) throw new LgError('TOKEN', `${what}: HTTP 401`, { code });
  const detail = code ? `code ${code}` : `HTTP ${res.status} ${String(text).slice(0, 120)}`;
  throw new LgError('UNAVAILABLE', `${what} failed: ${detail}`, { code, status: res.status });
}

export async function getGateway(country, clientId) {
  const r = await call(GATEWAY_URL, { headers: appHeaders({ country, clientId }) });
  const gw = v2Result(r, 'gateway');
  if (!gw?.thinq2Uri || !gw?.empTermsUri || !gw?.empSpxUri) {
    throw new LgError('UNAVAILABLE', 'gateway: unexpected answer');
  }
  return gw;
}

/**
 * Full sign-in with email + password (LG account login of the app).
 * The password is only used here and never returned.
 * @returns {Promise<{accessToken, refreshToken, expiresIn, oauthBaseUrl, thinq2Uri, userNo}>}
 */
export async function loginWithPassword({ email, password, country, clientId }) {
  const gw = await getGateway(country, clientId);
  const spx = withSlash(gw.empSpxUri);
  const emp = withSlash(gw.empTermsUri);
  const language = languageFor(country);

  const loginHeaders = {
    Accept: 'application/json',
    'X-Application-Key': APPLICATION_KEY,
    'X-Client-App-Key': CLIENT_APP_KEY,
    'X-Lge-Svccode': 'SVC709',
    'X-Device-Type': 'M01',
    'X-Device-Platform': 'ADR',
    'X-Device-Language-Type': 'IETF',
    'X-Device-Publish-Flag': 'Y',
    'X-Device-Country': country,
    'X-Device-Language': language,
    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
    'Accept-Language': 'en-US,en;q=0.9',
    'User-Agent': USER_AGENT
  };

  // 1. preLogin: LG returns a signature + its own encryption of the password hash.
  const pwHash = crypto.createHash('sha512').update(password).digest('hex');
  const pre = await call(new URL('preLogin', spx), {
    method: 'POST',
    headers: loginHeaders,
    body: new URLSearchParams({
      user_auth2: pwHash,
      log_param: `login request / user_id : ${email} / third_party : null / svc_list : SVC202,SVC710 / 3rd_service : `
    })
  });
  if (!pre.res.ok || !pre.json?.signature || !pre.json?.encrypted_pw) {
    throw new LgError('UNAVAILABLE', `preLogin failed: HTTP ${pre.res.status}`);
  }

  // 2. Account session: this is where a wrong email/password is rejected.
  const sess = await call(new URL(`emp/v2.0/account/session/${encodeURIComponent(email)}`, emp), {
    method: 'POST',
    headers: { ...loginHeaders, 'X-Signature': pre.json.signature, 'X-Timestamp': pre.json.tStamp },
    body: new URLSearchParams({ user_auth2: pre.json.encrypted_pw, password_hash_prameter_flag: 'Y', svc_list: 'SVC202,SVC710' })
  });
  const account = sess.json?.account;
  if (!account?.loginSessionID) {
    const e = sess.json?.error;
    const msg = e ? `${e.code || ''} ${e.message || ''}`.trim() : `HTTP ${sess.res.status}`;
    throw new LgError(sess.res.status >= 500 ? 'UNAVAILABLE' : 'CREDENTIALS', `LG sign-in rejected: ${msg}`);
  }

  // 3. EMP authorize. LG retired spx/searchKey (late 2026); the request is now
  //    signed server-side by spx/signature.
  const date = lgDate();
  const empData = new URLSearchParams({
    account_type: account.userIDType, client_id: CLIENT_APP_KEY, country_code: account.country,
    redirect_uri: EMP_REDIRECT, response_type: 'code', state: '12345', username: account.userID
  });
  const empUrl = new URL(`${EMP_AUTHORIZE_URL}?${empData}`);
  const sigUrl = new URL('signature', spx);
  sigUrl.search = new URLSearchParams({
    kind: 'oauth2', timestamp: `${empUrl.pathname}${empUrl.search}\n${date}`,
    key_name: 'OAUTH_SECRETKEY', sever_type: 'OP'
  });
  const sig = await call(sigUrl, { headers: { Accept: 'text/plain, */*', 'User-Agent': USER_AGENT } });
  const empSignature = String(sig.text).trim();
  if (!sig.res.ok || !/^[A-Za-z0-9+/]{16,128}={0,2}$/.test(empSignature)) {
    throw new LgError('UNAVAILABLE', `LG signature service failed: HTTP ${sig.res.status}`);
  }
  const authz = await call(empUrl, {
    headers: {
      'lgemp-x-app-key': OAUTH_CLIENT_KEY, 'lgemp-x-date': date,
      'lgemp-x-session-key': account.loginSessionID, 'lgemp-x-signature': empSignature,
      Accept: 'application/json', 'X-Device-Type': 'M01', 'X-Device-Platform': 'ADR',
      'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': USER_AGENT
    }
  });
  if (authz.json?.status !== 1 || !authz.json?.redirect_uri) {
    throw new LgError('UNAVAILABLE', `LG authorize failed: ${JSON.stringify(authz.json || authz.res.status).slice(0, 160)}`);
  }
  const redirect = new URL(authz.json.redirect_uri).searchParams;
  const oauthBaseUrl = withSlash(redirect.get('oauth2_backend_url'));

  // 4. Exchange the code for tokens.
  const tokens = await oauthTokenRequest(oauthBaseUrl, {
    code: redirect.get('code'), grant_type: 'authorization_code', redirect_uri: EMP_REDIRECT
  });
  if (!tokens.refresh_token) throw new LgError('UNAVAILABLE', 'LG token answer had no refresh token');

  // 5. User number (needed on every v2 call).
  const userNo = await getUserNumber(oauthBaseUrl, tokens.access_token);

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresIn: Number(tokens.expires_in) || 3600,
    oauthBaseUrl,
    thinq2Uri: withSlash(gw.thinq2Uri),
    userNo
  };
}

async function oauthTokenRequest(oauthBaseUrl, data) {
  const params = new URLSearchParams(data);
  const date = lgDate();
  const r = await call(new URL('oauth/1.0/oauth2/token', oauthBaseUrl), {
    method: 'POST',
    headers: {
      'x-lge-appkey': CLIENT_APP_KEY,
      'x-lge-oauth-signature': hmac(`/oauth/1.0/oauth2/token?${params}\n${date}`, OAUTH_SECRET_KEY),
      'x-lge-oauth-date': date,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': USER_AGENT
    },
    body: params
  });
  if (!r.res.ok || !r.json?.access_token) {
    const kind = r.res.status >= 400 && r.res.status < 500 ? 'TOKEN' : 'UNAVAILABLE';
    throw new LgError(kind, `LG token request failed: HTTP ${r.res.status} ${String(r.text).slice(0, 120)}`);
  }
  return r.json;
}

/** New access token from the refresh token, without signing in again. */
export async function refreshAccessToken({ oauthBaseUrl, refreshToken }) {
  const t = await oauthTokenRequest(oauthBaseUrl, { grant_type: 'refresh_token', refresh_token: refreshToken });
  return { accessToken: t.access_token, expiresIn: Number(t.expires_in) || 3600 };
}

async function getUserNumber(oauthBaseUrl, accessToken) {
  const date = lgDate();
  const r = await call(new URL('users/profile', oauthBaseUrl), {
    headers: {
      Accept: 'application/json', Authorization: `Bearer ${accessToken}`,
      'X-Lge-Svccode': 'SVC202', 'X-Application-Key': APPLICATION_KEY, 'lgemp-x-app-key': CLIENT_APP_KEY,
      'X-Device-Type': 'M01', 'X-Device-Platform': 'ADR',
      'x-lge-oauth-date': date, 'x-lge-oauth-signature': hmac(`/users/profile\n${date}`, OAUTH_SECRET_KEY),
      'User-Agent': USER_AGENT
    }
  });
  const userNo = r.json?.account?.userNo;
  if (!r.res.ok || !userNo) throw new LgError('UNAVAILABLE', `LG profile failed: HTTP ${r.res.status}`);
  return userNo;
}

// ---------- v2 calls (session = { thinq2Uri, country, clientId, accessToken, userNo }) ----------

const v2Get = async (session, path, what) =>
  v2Result(await call(new URL(path, session.thinq2Uri), { headers: appHeaders(session) }), what);

/** Registers the client id, as the app does at startup. */
export async function registerClient(session) {
  return v2Result(await call(new URL('service/users/client', session.thinq2Uri), {
    method: 'POST', headers: appHeaders(session)
  }), 'register client');
}

export async function listDevices(session) {
  const result = await v2Get(session, 'service/application/dashboard', 'device list');
  return Array.isArray(result?.item) ? result.item : [];
}

/**
 * Raw LG energy history, exactly as the app's AC module requests it.
 * NOTE: no `type=period` — with it LG returns all zeros.
 * @param {'hour'|'day'|'month'} period
 */
export async function getEnergyHistory(session, deviceId, period, startDate, endDate) {
  const q = new URLSearchParams({ period, startDate, endDate, saveEnergyYn: 'N' });
  const result = await v2Get(session, `service/aircon/${encodeURIComponent(deviceId)}/energy-history?${q}`, `energy-history ${period}`);
  if (!Array.isArray(result)) throw new LgError('UNAVAILABLE', `energy-history ${period}: unexpected answer`);
  return result;
}
