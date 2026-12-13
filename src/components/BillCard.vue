<template>
  <article class="bill-card">
    <header class="bill-head">
      <div class="bill-head-text">
        <div class="eyebrow">{{ hasSolar && !bill.solarWorkedOut ? 'AC electricity cost · grid only' : 'AC electricity cost' }}</div>
        <div class="bill-period">
          <q-icon name="calendar_month" size="16px" />
          {{ period }}
        </div>
      </div>
      <div v-if="savedAt" class="bill-saved">{{ savedAt }}</div>
    </header>

    <div class="bill-amount">
      <span class="bill-currency">₱</span>{{ money(bill.calculatedBill) }}
    </div>
    <!-- Saved with the solar split: the cost is grid only; show the cost without solar too. -->
    <div v-if="hasSolar && !bill.solarWorkedOut && bill.solarSavings > 0" class="bill-nosolar">
      Total, no solar deducted <b>₱{{ money(Number(bill.calculatedBill) + Number(bill.solarSavings)) }}</b>
    </div>

    <div v-if="share != null" class="bill-share">
      <div class="bill-share-row">
        <span>AC share of household use</span>
        <b>{{ share.toFixed(share < 10 ? 1 : 0) }}%</b>
      </div>
      <div class="bill-meter" role="meter" aria-label="AC share of household kWh" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(share)">
        <span :style="{ width: `${Math.min(100, share)}%` }" />
      </div>
    </div>

    <div v-if="hasSolar" class="bill-solar">
      <div class="bill-solar-bar" role="img" :aria-label="`${num(bill.acGridKwh)} kWh from the grid, ${num(bill.acSolarKwh)} kWh from solar and battery`">
        <span class="bill-solar-grid" :style="{ width: `${gridPct}%` }" />
        <span class="bill-solar-sun" :style="{ width: `${100 - gridPct}%` }" />
      </div>
      <div class="bill-solar-rows">
        <div><span class="bill-dot bill-dot--grid" />From grid <b>{{ num(bill.acGridKwh) }}<small> kWh</small></b></div>
        <div>
          <span class="bill-dot bill-dot--sun" />Solar &amp; battery <b>{{ num(bill.acSolarKwh) }}<small> kWh</small></b>
          <span v-if="bill.solarSavings != null" class="bill-solar-saved">saved ₱{{ money(bill.solarSavings) }}</span>
        </div>
      </div>
    </div>

    <dl class="bill-facts">
      <div>
        <dt>Rate</dt>
        <dd>₱{{ money(bill.ratePerKwh) }}<small>/kWh</small></dd>
      </div>
      <div>
        <dt>AC used</dt>
        <dd>{{ num(bill.deviceTotalKwh) }}<small> kWh</small></dd>
      </div>
      <div>
        <dt>Household bill</dt>
        <dd>₱{{ num(bill.householdAmountDue) }}</dd>
      </div>
      <div>
        <dt>Household use</dt>
        <dd>{{ num(bill.householdTotalKwh) }}<small> kWh</small></dd>
      </div>
      <template v-if="detailed">
        <div v-if="bill.avgKwhPerDay != null">
          <dt>Average / day</dt>
          <dd>{{ num(bill.avgKwhPerDay) }}<small> kWh</small></dd>
        </div>
        <div v-if="bill.daysActive != null">
          <dt>Days active</dt>
          <dd>{{ bill.daysActive }}</dd>
        </div>
        <div v-if="bill.peakDayKwh != null">
          <dt>Peak day</dt>
          <dd>{{ num(bill.peakDayKwh) }}<small> kWh</small></dd>
        </div>
      </template>
    </dl>

    <footer v-if="$slots.actions" class="bill-actions">
      <slot name="actions" />
    </footer>
  </article>
</template>

<script setup>
import { computed } from 'vue'

// One bill result. Used by the bill calculator and the Bills page.
const props = defineProps({
  /** { calculatedBill, ratePerKwh, deviceTotalKwh, householdAmountDue, householdTotalKwh, avgKwhPerDay?, daysActive?, peakDayKwh?,
   *    acGridKwh?, acSolarKwh?, solarSavings? (bills split into grid / solar) } */
  bill: { type: Object, required: true },
  period: { type: String, default: '' },
  savedAt: { type: String, default: '' },
  detailed: { type: Boolean, default: true },
})

const share = computed(() => {
  const d = Number(props.bill.deviceTotalKwh)
  const h = Number(props.bill.householdTotalKwh)
  return d > 0 && h > 0 ? (d / h) * 100 : null
})

// Saved with the solar split: the AC's grid kWh (charged) vs solar / battery kWh (free).
const hasSolar = computed(() => props.bill.acGridKwh != null && props.bill.acSolarKwh != null)
const gridPct = computed(() => {
  const g = Number(props.bill.acGridKwh) || 0
  const s = Number(props.bill.acSolarKwh) || 0
  return g + s > 0 ? (g / (g + s)) * 100 : 100
})

const money = (v) =>
  Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 }))
</script>

<style scoped>
.bill-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
  border-radius: 20px;
  background: var(--app-surface);
  border: 1px solid var(--app-border);
  box-shadow: var(--panel-shadow);
  color: var(--app-ink);
  height: 100%;
}
.bill-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}
.bill-period {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--app-ink);
}
.bill-period .q-icon {
  color: var(--app-muted);
}
.bill-saved {
  font-size: 11.5px;
  color: var(--app-faint);
  text-align: right;
  white-space: nowrap;
}
.bill-amount {
  font-size: 40px;
  font-weight: 750;
  letter-spacing: -0.03em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--tone-cost);
}
.bill-nosolar {
  margin-top: -8px;
  font-size: 12px;
  color: var(--app-muted);
}
.bill-nosolar b {
  font-variant-numeric: tabular-nums;
  color: var(--app-ink);
}
.bill-currency {
  font-size: 0.6em;
  font-weight: 650;
  margin-right: 2px;
  vertical-align: 0.28em;
}
.bill-share-row {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--app-muted);
  margin-bottom: 6px;
}
.bill-share-row b {
  color: var(--app-ink);
  font-variant-numeric: tabular-nums;
}
.bill-meter {
  height: 8px;
  border-radius: 999px;
  background: var(--app-surface-3);
  overflow: hidden;
}
.bill-meter span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8, var(--tone-energy));
}
.bill-solar {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.bill-solar-bar {
  display: flex;
  height: 8px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--app-surface-3);
}
.bill-solar-grid {
  background: #db2777;
}
.bill-solar-sun {
  background: #f59e0b;
}
.bill-solar-rows {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  font-size: 12px;
  color: var(--app-muted);
}
.bill-solar-rows b {
  display: block;
  margin-top: 2px;
  font-size: 15px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  color: var(--app-ink);
}
.bill-solar-rows small {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--app-muted);
}
.bill-solar-saved {
  display: block;
  margin-top: 1px;
  font-size: 11.5px;
  font-weight: 600;
  color: #d97706;
}
.bill-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: 50%;
  vertical-align: 1px;
}
.bill-dot--grid {
  background: #db2777;
}
.bill-dot--sun {
  background: #f59e0b;
}
.bill-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  margin: 0;
  border-radius: 14px;
  overflow: hidden;
  background: var(--app-border);
  border: 1px solid var(--app-border);
}
.bill-facts > div {
  padding: 10px 12px;
  background: var(--app-surface-2);
  min-width: 0;
}
.bill-facts > div:last-child:nth-child(odd) {
  grid-column: span 2;
}
.bill-facts dt {
  font-size: 11.5px;
  color: var(--app-muted);
  font-weight: 550;
}
.bill-facts dd {
  margin: 2px 0 0;
  font-size: 15px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  color: var(--app-ink);
}
.bill-facts small {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--app-muted);
}
.bill-actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-top: auto;
}
</style>
