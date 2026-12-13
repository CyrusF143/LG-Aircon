// Calls the server's hourly AC energy + LG account routes
// (server/acHourlyEnergy.js). Every call carries the Firebase ID token so the
// server knows which signed-in user is asking.

import { auth } from 'src/boot/firebase';

const baseUrl = process.env.AC_ENERGY_SERVER_URL || 'http://localhost:4000';

async function request(method, path, body) {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in again');
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const err = new Error(data.error || `Server error (HTTP ${res.status})`);
    err.kind = data.kind;
    err.cooldownUntil = data.cooldownUntil;
    throw err;
  }
  return data;
}

export const lgAccountApi = {
  status: () => request('GET', '/api/lg-account/status'),
  connect: (email, password) => request('POST', '/api/lg-account/connect', { email, password }),
  disconnect: () => request('POST', '/api/lg-account/disconnect'),
  retry: () => request('POST', '/api/lg-account/retry')
};

export const solarBillingApi = {
  /** The house's grid share per hour of one day: { hasData, dayShare, hours: [{ hour, gridShare, estimated }] } */
  hourly: (date) => request('GET', `/api/solar/hourly?date=${encodeURIComponent(date)}`),
  /**
   * The AC's grid vs solar kWh for a bill's dates (inclusive, at most 32 days):
   * { totals: { acKwh, acGridKwh, acSolarKwh, houseGridKwh, hourlyDays, estimatedDays, noSolarDays, … }, days: [...] }
   */
  acSolar: (from, to) =>
    request('GET', `/api/billing/ac-solar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  /**
   * Grid vs solar per month (YYYY-MM, at most 24): { months: [{ month, acKwh, acGridKwh, acSolarKwh,
   * splitDays, noSolarDays, pendingDays }], pending } — pending > 0: ask again for the rest.
   */
  acSolarMonthly: (from, to) =>
    request('GET', `/api/billing/ac-solar-monthly?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
};

export const acEnergyApi = {
  /** One day's 24 hours: LG live first, saved copy / recorder if LG is down. */
  hourly: (date) => request('GET', `/api/ac-energy/hourly?date=${encodeURIComponent(date)}`),
  /** One chunk of "Sync missing data"; call again until `done`. */
  syncMissing: () => request('POST', '/api/ac-energy/sync-missing')
};
