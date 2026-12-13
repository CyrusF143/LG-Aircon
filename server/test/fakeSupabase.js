// Minimal in-memory stand-in for the parts of supabase-js the server uses:
// from(t).select().eq().gte().in().maybeSingle(), upsert(), update().eq(), delete().eq().

const PRIMARY_KEYS = {
  ac_hourly_energy: ['device_id', 'used_date', 'hour'],
  ac_hourly_days: ['device_id', 'used_date'],
  lg_v2_account: ['id'],
  ac_energy_readings: ['id']
};

export function createFakeSupabase(initial = {}) {
  const tables = Object.fromEntries(Object.entries(initial).map(([t, rows]) => [t, rows.map((r) => ({ ...r }))]));
  const table = (t) => (tables[t] ||= []);
  const keyOf = (t, row) => (PRIMARY_KEYS[t] || ['id']).map((k) => row[k]).join('|');

  function query(t) {
    const filters = [];
    let op = { kind: 'select' };
    let sort = null;
    let max = Infinity;
    const q = {
      select() { op = op.kind === 'select' ? { kind: 'select' } : op; return q; },
      eq(col, val) { filters.push((r) => r[col] === val); return q; },
      gte(col, val) { filters.push((r) => r[col] >= val); return q; },
      in(col, vals) { filters.push((r) => vals.includes(r[col])); return q; },
      order(col, { ascending = true } = {}) { sort = { col, dir: ascending ? 1 : -1 }; return q; },
      limit(n) { max = n; return q; },
      update(patch) { op = { kind: 'update', patch }; return q; },
      delete() { op = { kind: 'delete' }; return q; },
      upsert(rows) {
        for (const row of [].concat(rows)) {
          const list = table(t);
          const i = list.findIndex((r) => keyOf(t, r) === keyOf(t, row));
          if (i >= 0) list[i] = { ...list[i], ...row }; else list.push({ ...row });
        }
        return Promise.resolve({ data: null, error: null });
      },
      maybeSingle() {
        return run().then(({ data, error }) => ({ data: data?.[0] ?? null, error }));
      },
      then(resolve, reject) { return run().then(resolve, reject); }
    };
    function run() {
      const list = table(t);
      let hits = list.filter((r) => filters.every((f) => f(r)));
      if (sort) hits = [...hits].sort((a, b) => (a[sort.col] > b[sort.col] ? 1 : a[sort.col] < b[sort.col] ? -1 : 0) * sort.dir);
      if (op.kind === 'select') hits = hits.slice(0, max);
      if (op.kind === 'update') hits.forEach((r) => Object.assign(r, op.patch));
      if (op.kind === 'delete') tables[t] = list.filter((r) => !hits.includes(r));
      return Promise.resolve({ data: hits.map((r) => ({ ...r })), error: null });
    }
    return q;
  }

  return { from: query, tables };
}
