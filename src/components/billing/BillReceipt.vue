<script setup>
import { computed } from 'vue'
import { fmtDateRange, fmtDateTime, fmtNumber, fmtPeso } from 'src/lib/format'

/**
 * One bill as a printable card. Always light and styled inline (no Tailwind),
 * so the downloaded PNG (lib/download.js) looks the same in light and dark
 * mode. `bill` uses the saved record fields (lib/bills.js).
 */
const props = defineProps({
  bill: { type: Object, required: true },
})

const b = computed(() => props.bill)
const num = (v, d = 2) => fmtNumber(typeof v === 'number' ? v : parseFloat(v), d)

const stats = computed(() => [
  { label: 'Household bill', value: fmtPeso(Number(b.value.householdAmountDue)) },
  { label: 'Household use', value: `${num(b.value.householdTotalKwh, 0)} kWh` },
  { label: 'Rate', value: `${fmtPeso(Number(b.value.ratePerKwh))} / kWh` },
  { label: 'Aircon use', value: `${num(b.value.deviceTotalKwh)} kWh` },
  { label: 'Avg per active day', value: `${num(b.value.avgKwhPerDay)} kWh` },
  { label: 'Active days', value: String(b.value.daysActive ?? '—') },
])

// Inline styles (see note above).
const S = {
  card: 'width:360px;max-width:100%;box-sizing:border-box;padding:20px;border-radius:20px;background:linear-gradient(160deg,#eff6ff 0%,#ffffff 55%,#f0fdf4 100%);border:1px solid #dbeafe;font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;color:#0f172a;',
  head: 'display:flex;align-items:center;gap:10px;margin-bottom:14px;',
  logo: 'width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#38bdf8,#2563eb);color:#fff;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;',
  title: 'margin:0;font-size:14px;font-weight:700;line-height:1.2;',
  sub: 'margin:2px 0 0;font-size:12px;color:#64748b;',
  grid: 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;',
  chip: 'background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:8px 10px;',
  chipLabel: 'margin:0;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;color:#94a3b8;',
  chipValue: 'margin:2px 0 0;font-size:14px;font-weight:600;color:#0f172a;',
  total: 'background:#ffffff;border:1px solid #bbf7d0;border-radius:16px;padding:14px;text-align:center;',
  totalLabel: 'margin:0;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;',
  totalValue: 'margin:4px 0 0;font-size:34px;font-weight:800;letter-spacing:-0.02em;color:#15803d;line-height:1.1;',
  foot: 'margin:10px 0 0;display:flex;justify-content:space-between;font-size:10px;color:#94a3b8;',
}
</script>

<template>
  <div :style="S.card">
    <div :style="S.head">
      <div :style="S.logo" aria-hidden="true">❄</div>
      <div>
        <p :style="S.title">Aircon electricity cost</p>
        <p :style="S.sub">{{ fmtDateRange(b.dateRange) || 'Selected period' }}</p>
      </div>
    </div>

    <div :style="S.grid">
      <div v-for="s in stats" :key="s.label" :style="S.chip">
        <p :style="S.chipLabel">{{ s.label }}</p>
        <p :style="S.chipValue">{{ s.value }}</p>
      </div>
    </div>

    <div :style="S.total">
      <p :style="S.totalLabel">Your aircon's share</p>
      <p :style="S.totalValue">{{ fmtPeso(Number(b.calculatedBill)) }}</p>
    </div>

    <p :style="S.foot">
      <span>AirCon Monitor</span>
      <span v-if="b.savedAt">Saved {{ fmtDateTime(b.savedAt) }}</span>
    </p>
  </div>
</template>
