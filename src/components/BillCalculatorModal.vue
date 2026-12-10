<template>
  <q-dialog
    :model-value="modelValue"
    transition-show="scale"
    transition-hide="scale"
    @update:model-value="emit('update:modelValue', $event)"
    @hide="onDialogHide"
  >
    <DialogShell
      title="Calculate electricity bill"
      :subtitle="periodLabel || displayDateRange || 'Estimate your AC energy cost'"
      icon="calculate"
      tone="cost"
      width="480px"
      popup
    >
      <!-- Inputs -->
      <div v-if="!calculatedBill" class="calc-form">
        <p class="calc-intro">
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

        <div class="calc-preview" :class="{ 'calc-preview--ready': previewRate }">
          <div>
            <div class="calc-preview-label">Rate per kWh</div>
            <div class="calc-preview-value">{{ previewRate ? `₱${previewRate}` : '—' }}</div>
          </div>
          <q-icon name="arrow_forward" class="text-faint" />
          <div class="text-right">
            <div class="calc-preview-label">AC cost</div>
            <div class="calc-preview-value calc-preview-cost">{{ previewCost ? `₱${previewCost}` : '—' }}</div>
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
            :disable="!billCalc.totalAmountDue || !billCalc.totalKwhUsed || !energyStats"
            @click="calculateBill"
          />
        </template>
        <template v-else>
          <q-btn flat color="primary" icon="edit" label="Edit" @click="calculatedBill = null; ratePerKwh = null" />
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
  }
});

const emit = defineEmits(['update:modelValue']);

const $q = useQuasar();

const billCalc = ref({ totalAmountDue: null, totalKwhUsed: null });
const calculatedBill = ref(null);
const ratePerKwh = ref(null);
const savingImage = ref(false);
const billResultRef = ref(null);

// Live preview while typing
const previewRate = computed(() => {
  const { totalAmountDue: a, totalKwhUsed: k } = billCalc.value;
  return a > 0 && k > 0 ? (a / k).toFixed(2) : null;
});
const previewCost = computed(() =>
  previewRate.value && props.energyStats
    ? (previewRate.value * parseFloat(props.energyStats.total)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : null
);

const resultBill = computed(() => ({
  calculatedBill: calculatedBill.value,
  ratePerKwh: ratePerKwh.value,
  deviceTotalKwh: props.energyStats?.total,
  householdAmountDue: billCalc.value.totalAmountDue,
  householdTotalKwh: billCalc.value.totalKwhUsed,
}));

const onDialogHide = () => {
  calculatedBill.value = null;
  ratePerKwh.value = null;
  billCalc.value = { totalAmountDue: null, totalKwhUsed: null };
};

const calculateBill = () => {
  if (!billCalc.value.totalAmountDue || !billCalc.value.totalKwhUsed || !props.energyStats) {
    $q.notify({ type: 'warning', message: 'Please fill in all fields', icon: 'warning' });
    return;
  }
  ratePerKwh.value = (billCalc.value.totalAmountDue / billCalc.value.totalKwhUsed).toFixed(2);
  calculatedBill.value = (ratePerKwh.value * parseFloat(props.energyStats.total)).toFixed(2);
};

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
      await addDoc(collection(firestore, 'users', uid, 'bills'), {
        dateRange: props.displayDateRange,
        householdAmountDue: billCalc.value.totalAmountDue,
        householdTotalKwh: billCalc.value.totalKwhUsed,
        ratePerKwh: parseFloat(ratePerKwh.value),
        deviceTotalKwh: parseFloat(props.energyStats.total),
        avgKwhPerDay: parseFloat(props.energyStats.average),
        daysActive: props.energyStats.daysActive,
        peakDayKwh: parseFloat(props.energyStats.maxDayKwh),
        calculatedBill: parseFloat(calculatedBill.value),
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
</style>
