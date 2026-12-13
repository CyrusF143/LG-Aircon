<template>
  <q-dialog
    :model-value="modelValue"
    transition-show="scale"
    transition-hide="scale"
    @update:model-value="emit('update:modelValue', $event)"
    @show="loadSplit"
    @hide="onDialogHide"
  >
    <DialogShell
      title="Calculate electricity bill"
      :subtitle="periodLabel || displayDateRange || 'Estimate your AC energy cost'"
      icon="calculate"
      tone="cost"
      width="500px"
      popup
    >
      <!-- Inputs -->
      <div v-if="!calculatedBill" class="calc-form">
        <!-- Grid vs solar (daily ranges, from the server) -->
        <div v-if="range" class="calc-solar" :aria-busy="split.loading ? 'true' : 'false'">
          <template v-if="split.loading">
            <div class="calc-solar-title"><q-spinner size="16px" /> Checking how much came from solar…</div>
            <q-skeleton type="rect" height="10px" class="calc-solar-skel" />
          </template>

          <template v-else-if="splitTotals && splitTotals.acKwh > 0">
            <div class="calc-solar-title">
              <q-icon name="solar_power" size="18px" />
              Your AC used <b>{{ fmt(deviceKwh) }} kWh</b>
            </div>
            <div class="calc-solar-bar" role="img" :aria-label="`${fmtPct(gridShare)} from the grid, ${fmtPct(1 - gridShare)} from solar and battery`">
              <span class="calc-solar-grid" :style="{ width: `${gridShare * 100}%` }" />
              <span class="calc-solar-sun" :style="{ width: `${(1 - gridShare) * 100}%` }" />
            </div>
            <div class="calc-solar-legend">
              <div>
                <span class="dot dot--grid" />From grid
                <b>{{ fmt(deviceKwh * gridShare) }} kWh</b>
                <small>on your bill</small>
              </div>
              <div>
                <span class="dot dot--sun" />Solar &amp; battery
                <b>{{ fmt(deviceKwh * (1 - gridShare)) }} kWh</b>
                <small>free</small>
              </div>
            </div>
            <p class="calc-solar-note">{{ coverageText }}</p>
          </template>

          <template v-else-if="splitTotals">
            <div class="calc-solar-title"><q-icon name="solar_power" size="18px" /> No AC use found for these dates in the hourly data.</div>
            <p class="calc-solar-note">The whole AC usage is charged at the bill's rate.</p>
          </template>

          <template v-else-if="split.error">
            <div class="calc-solar-title calc-solar-title--warn">
              <q-icon name="cloud_off" size="18px" />
              {{ split.error.kind === 'SOLAR_CONFIG' ? 'Solar isn’t set up on the server yet.' : 'Couldn’t get the solar split.' }}
            </div>
            <p class="calc-solar-note">
              The whole AC usage is charged at the bill's rate.
              <template v-if="split.error.kind !== 'SOLAR_CONFIG'">({{ split.error.message }})</template>
            </p>
            <q-btn v-if="split.error.kind !== 'SOLAR_CONFIG'" flat dense no-caps color="primary" icon="refresh" label="Try again" @click="loadSplit" />
          </template>
        </div>

        <p v-else class="calc-intro">
          Enter the totals from your household electric bill. The app works out the rate per kWh
          and applies it to the <b>{{ energyStats?.total || '0.00' }} kWh</b> your AC used.
        </p>

        <q-input
          v-model.number="billCalc.totalAmountDue"
          type="number"
          outlined
          label="Total amount due"
          prefix="₱"
          inputmode="decimal"
          :rules="[val => !val || val > 0 || 'Must be greater than 0']"
          hide-bottom-space
        >
          <template #prepend><q-icon name="receipt_long" /></template>
        </q-input>

        <q-input
          v-model.number="billCalc.totalKwhUsed"
          type="number"
          outlined
          label="Total kWh used"
          suffix="kWh"
          inputmode="decimal"
          :rules="[val => !val || val > 0 || 'Must be greater than 0']"
          hide-bottom-space
        >
          <template #prepend><q-icon name="electric_meter" /></template>
        </q-input>

        <div v-if="meterMismatch" class="calc-check" role="note">
          <q-icon name="info" size="18px" />
          <span>
            Your solar meter shows <b>{{ fmt(splitTotals.houseGridKwh) }} kWh</b> bought from the grid for these dates,
            but the bill says <b>{{ fmt(billCalc.totalKwhUsed) }} kWh</b>. If the dates don't match the bill's
            period covered, the split will be off.
          </span>
        </div>

        <div class="calc-preview" :class="{ 'calc-preview--ready': preview }">
          <div>
            <div class="calc-preview-label">Rate per kWh</div>
            <div class="calc-preview-value">{{ preview ? `₱${preview.rate.toFixed(2)}` : '—' }}</div>
          </div>
          <q-icon name="arrow_forward" class="text-faint" />
          <div v-if="preview?.hasSolar" class="calc-preview-totals">
            <div class="calc-preview-row">
              <span class="calc-preview-label">Total, no solar deducted</span>
              <span class="calc-preview-plain">₱{{ money(preview.costNoSolar) }}</span>
            </div>
            <div class="calc-preview-row">
              <span class="calc-preview-label">Total, solar deducted</span>
              <span class="calc-preview-value calc-preview-cost">₱{{ money(preview.cost) }}</span>
            </div>
            <div class="calc-preview-saved">Solar saved ₱{{ money(preview.solarSavings) }}</div>
          </div>
          <div v-else class="text-right">
            <div class="calc-preview-label">AC cost</div>
            <div class="calc-preview-value calc-preview-cost">{{ preview ? `₱${money(preview.cost)}` : '—' }}</div>
          </div>
        </div>
      </div>

      <!-- Result -->
      <transition name="slide-fade">
        <div v-if="calculatedBill" ref="billResultRef" class="calc-result">
          <BillCard :bill="resultBill" :period="periodLabel || displayDateRange" :detailed="false" />
        </div>
      </transition>

      <template #actions>
        <template v-if="!calculatedBill">
          <q-btn v-close-popup flat label="Cancel" class="text-muted" />
          <q-btn
            label="Calculate"
            color="primary"
            icon="calculate"
            unelevated
            :disable="!preview || split.loading"
            @click="calculateBill"
          />
        </template>
        <template v-else>
          <q-btn flat color="primary" icon="edit" label="Edit" @click="calculatedBill = null" />
          <q-btn
            label="Save & download"
            color="positive"
            icon="save_alt"
            unelevated
            :loading="savingImage"
            @click="saveAsImage"
          />
        </template>
      </template>
    </DialogShell>
  </q-dialog>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useQuasar } from 'quasar';
import html2canvas from 'html2canvas';
import { auth, firestore } from 'src/boot/firebase';
import { collection, addDoc } from 'firebase/firestore';
import DialogShell from 'src/components/ui/DialogShell.vue';
import BillCard from 'src/components/BillCard.vue';
import { computeSolarBill } from 'src/lib/bills';
import { solarBillingApi } from 'src/services/acEnergyApi';

const props = defineProps({
  modelValue: {
    type: Boolean,
    required: true
  },
  energyStats: {
    type: Object,
    default: null
  },
  /** Shown to the user, e.g. "Nov 27, 2026 – Dec 11, 2026" (displayDateRange is what is saved). */
  periodLabel: { type: String, default: '' },
  displayDateRange: {
    type: String,
    default: ''
  },
  /**
   * { from, to } ("YYYY-MM-DD") for a daily range: the AC's energy is then
   * split into grid (charged) and solar / battery (free) from the server.
   * null (monthly ranges): the whole AC usage is charged, as before.
   */
  range: { type: Object, default: null }
});

const emit = defineEmits(['update:modelValue']);

const $q = useQuasar();

const billCalc = ref({ totalAmountDue: null, totalKwhUsed: null });
const calculatedBill = ref(null); // the computeSolarBill result once "Calculate" is pressed
const savingImage = ref(false);
const billResultRef = ref(null);

// ---- Grid vs solar split ----
const split = ref({ loading: false, data: null, error: null });
let splitKey = '';

async function loadSplit() {
  if (!props.range) return;
  const key = `${props.range.from}|${props.range.to}`;
  if (splitKey === key && split.value.data) return;
  splitKey = key;
  split.value = { loading: true, data: null, error: null };
  try {
    const data = await solarBillingApi.acSolar(props.range.from, props.range.to);
    if (splitKey === key) split.value = { loading: false, data, error: null };
  } catch (err) {
    if (splitKey === key) split.value = { loading: false, data: null, error: err };
  }
}

const splitTotals = computed(() => split.value.data?.totals || null);
const deviceKwh = computed(() => parseFloat(props.energyStats?.total) || 0);
const gridShare = computed(() => {
  const t = splitTotals.value;
  return t && t.acKwh > 0 ? Math.min(1, Math.max(0, t.acGridKwh / t.acKwh)) : 1;
});
const coverageText = computed(() => {
  const t = splitTotals.value;
  if (!t) return '';
  const parts = [`Matched hour by hour with your solar data on ${t.hourlyDays} of ${t.days} days`];
  if (t.estimatedDays) parts.push(`${t.estimatedDays} partly by the day's average`);
  if (t.noSolarDays) parts.push(`${t.noSolarDays} without solar data (counted as grid)`);
  return `${parts.join('; ')}.`;
});
// The solar meter's grid import vs the bill's kWh: >10% apart usually means
// the dates aren't the bill's period.
const meterMismatch = computed(() => {
  const t = splitTotals.value;
  const billKwh = billCalc.value.totalKwhUsed;
  if (!t || !(t.houseGridKwh > 0) || !(billKwh > 0) || t.noSolarDays) return false;
  return Math.abs(t.houseGridKwh - billKwh) / billKwh > 0.1;
});

// ---- Calculation (live preview, then the result card) ----
const preview = computed(() =>
  props.energyStats
    ? computeSolarBill({
        amountDue: billCalc.value.totalAmountDue,
        householdKwh: billCalc.value.totalKwhUsed,
        deviceKwh: props.energyStats.total,
        split: splitTotals.value
      })
    : null
);

const resultBill = computed(() => {
  const r = calculatedBill.value;
  return {
    calculatedBill: r?.cost,
    ratePerKwh: r?.rate,
    deviceTotalKwh: props.energyStats?.total,
    householdAmountDue: billCalc.value.totalAmountDue,
    householdTotalKwh: billCalc.value.totalKwhUsed,
    ...(r?.hasSolar ? { acGridKwh: r.gridKwh, acSolarKwh: r.solarKwh, solarSavings: r.solarSavings } : {})
  };
});

const onDialogHide = () => {
  calculatedBill.value = null;
  billCalc.value = { totalAmountDue: null, totalKwhUsed: null };
};

const calculateBill = () => {
  if (!preview.value) {
    $q.notify({ type: 'warning', message: 'Please fill in all fields', icon: 'warning' });
    return;
  }
  calculatedBill.value = preview.value;
};

const money = (v) => Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (v) => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const fmtPct = (v) => `${Math.round(v * 100)}%`;

const saveAsImage = async () => {
  if (!billResultRef.value) return;
  savingImage.value = true;

  try {
    const canvas = await html2canvas(billResultRef.value, {
      backgroundColor: '#ffffff',
      scale: 2,
      // Always export the light version of the card, even in dark mode.
      onclone: (doc) => doc.body.classList.remove('body--dark'),
    });

    const dataUrl = canvas.toDataURL('image/png');
    const filename = `AC-Bill-${props.displayDateRange.replace(/\//g, '-').replace(' – ', '_to_')}.png`;

    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();

    $q.notify({ type: 'positive', message: 'Image downloaded! Saving to cloud...', icon: 'download' });

    const uid = auth.currentUser?.uid;
    if (uid) {
      const r = calculatedBill.value;
      const t = splitTotals.value;
      await addDoc(collection(firestore, 'users', uid, 'bills'), {
        dateRange: props.displayDateRange,
        householdAmountDue: billCalc.value.totalAmountDue,
        householdTotalKwh: billCalc.value.totalKwhUsed,
        ratePerKwh: Math.round(r.rate * 10000) / 10000,
        deviceTotalKwh: parseFloat(props.energyStats.total),
        avgKwhPerDay: parseFloat(props.energyStats.average),
        daysActive: props.energyStats.daysActive,
        peakDayKwh: parseFloat(props.energyStats.maxDayKwh),
        calculatedBill: r.cost,
        ...(r.hasSolar
          ? {
              acGridKwh: r.gridKwh,
              acSolarKwh: r.solarKwh,
              solarSavings: r.solarSavings,
              solarHourlyDays: t.hourlyDays,
              solarEstimatedDays: t.estimatedDays,
              solarMissingDays: t.noSolarDays,
              houseGridKwh: t.houseGridKwh
            }
          : {}),
        savedAt: new Date().toISOString()
      });
      $q.notify({ type: 'positive', message: 'Bill saved to your bill history', icon: 'cloud_done' });
      emit('update:modelValue', false);
    }

  } catch (err) {
    $q.notify({ type: 'negative', message: `Error: ${err.message}`, icon: 'error' });
  } finally {
    savingImage.value = false;
  }
};
</script>

<style scoped>
.calc-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.calc-intro {
  margin: 0 0 4px;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--app-muted);
}
.calc-intro b {
  color: var(--app-ink);
}
.calc-preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  border: 1px dashed var(--app-border-strong);
  background: var(--app-surface-2);
  transition: border-color 0.2s, background 0.2s;
}
.calc-preview--ready {
  border-style: solid;
  border-color: transparent;
  background: var(--tone-cost-bg);
}
.calc-preview-label {
  font-size: 12px;
  color: var(--app-muted);
}
.calc-preview-value {
  font-size: 18px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--app-ink);
}
.calc-preview-cost {
  color: var(--tone-cost);
}
.calc-result {
  padding: 4px;
  background: var(--app-surface);
}
.calc-result :deep(.bill-card) {
  box-shadow: none;
}
.slide-fade-enter-active {
  transition: all 0.3s var(--ease-out);
}
.slide-fade-enter-from {
  transform: translateY(10px);
  opacity: 0;
}
.calc-solar {
  --c-grid: #db2777;
  --c-sun: #f59e0b;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--app-border);
  background: var(--app-surface-2);
}
.calc-solar-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  color: var(--app-muted);
}
.calc-solar-title .q-icon {
  color: var(--c-sun);
}
.calc-solar-title b {
  color: var(--app-ink);
}
.calc-solar-title--warn .q-icon {
  color: var(--tone-warning);
}
.calc-solar-skel {
  border-radius: 999px;
}
.calc-solar-bar {
  display: flex;
  height: 10px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--app-surface-3);
}
.calc-solar-grid {
  background: var(--c-grid);
}
.calc-solar-sun {
  background: var(--c-sun);
}
.calc-solar-legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  font-size: 12.5px;
  color: var(--app-muted);
}
.calc-solar-legend b {
  display: block;
  margin-top: 2px;
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--app-ink);
}
.calc-solar-legend small {
  font-size: 11.5px;
  color: var(--app-faint);
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: 50%;
  vertical-align: 1px;
}
.dot--grid {
  background: var(--c-grid);
}
.dot--sun {
  background: var(--c-sun);
}
.calc-solar-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--app-faint);
}
.calc-check {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: rgba(245, 158, 11, 0.1);
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--app-muted);
}
.calc-check .q-icon {
  flex-shrink: 0;
  color: var(--tone-warning);
}
.calc-check b {
  color: var(--app-ink);
}
.calc-preview-totals {
  display: grid;
  gap: 2px;
  text-align: right;
}
.calc-preview-row {
  display: flex;
  align-items: baseline;
  justify-content: flex-end;
  gap: 10px;
}
.calc-preview-plain {
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--app-muted);
}
.calc-preview-saved {
  margin-top: 2px;
  font-size: 12px;
  font-weight: 600;
  color: #d97706;
}
body.body--dark .calc-preview-saved {
  color: #fbbf24;
}
</style>
