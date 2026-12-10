<template>
  <div v-if="!editing" class="cycle-row">
    <q-icon name="edit_calendar" size="16px" class="cycle-icon" />
    <span v-if="readingDay != null">
      Meter read on the <strong>{{ ordinal(readingDay) }}</strong>
      <template v-if="source === 'bills'"> (from your last bill)</template>
    </span>
    <span v-else>Billing cycle not set</span>
    <button type="button" class="cycle-link" @click="open">{{ readingDay != null ? 'Change' : 'Set it' }}</button>
  </div>

  <div v-else class="cycle-edit" role="group" aria-label="Billing cycle">
    <div class="cycle-edit-row">
      <span>Meter read on the</span>
      <q-select
        v-model="day"
        :options="DAY_OPTIONS"
        emit-value
        map-options
        dense
        outlined
        options-dense
        class="cycle-select"
        aria-label="Reading day"
      />
      <span>of each month</span>
    </div>
    <p class="cycle-note">
      Current bill: <span class="tabular">{{ fmtDate(preview.from) }} – {{ fmtDate(preview.to) }}</span>.
      Your bill shows the reading dates under “period covered”.
    </p>
    <p v-if="errorText" class="cycle-error">{{ errorText }}</p>
    <div class="cycle-actions">
      <q-btn unelevated no-caps color="primary" label="Save" :loading="pending" @click="submit(day)" />
      <q-btn flat no-caps label="Cancel" class="cycle-cancel" :disable="pending" @click="editing = false" />
      <q-space />
      <button v-if="source === 'setting'" type="button" class="cycle-link" :disabled="pending" @click="submit(null)">Clear</button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { cycleContaining, ordinal } from 'src/lib/cycle'
import { fmtDate } from 'src/lib/format'

/**
 * Billing cycle setting: the day of the month the meter is read (the 26th →
 * bills run from the 27th to the 26th). "Meter read on the 26th · Change",
 * which opens an inline editor.
 */
const props = defineProps({
  readingDay: { type: Number, default: null },
  /** 'setting' (saved), 'bills' (from the newest bill) or null */
  source: { type: String, default: null },
  today: { type: String, required: true },
  /** async (day | null) => void */
  save: { type: Function, required: true },
})
const emit = defineEmits(['saved'])

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: ordinal(i + 1) }))

const editing = ref(false)
const day = ref(26)
const pending = ref(false)
const errorText = ref('')
const preview = computed(() => cycleContaining(props.today, day.value))

function open() {
  day.value = props.readingDay ?? 26
  errorText.value = ''
  editing.value = true
}

async function submit(value) {
  pending.value = true
  errorText.value = ''
  try {
    await props.save(value)
    editing.value = false
    emit('saved', value)
  } catch (err) {
    errorText.value = err?.message || "Couldn't save the billing cycle."
  } finally {
    pending.value = false
  }
}

</script>

<style scoped>
.cycle-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: 12.5px;
  color: var(--app-muted);
}
.cycle-row strong {
  font-weight: 600;
  color: var(--app-ink);
}
.cycle-icon {
  color: var(--app-faint);
}
.cycle-link {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 600;
  color: var(--app-primary-solid);
  cursor: pointer;
}
.cycle-link:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}
.cycle-link:disabled {
  opacity: 0.5;
  cursor: default;
}
body.body--dark .cycle-link {
  color: #60a5fa;
}
.cycle-edit {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 560px;
  padding: 12px 14px;
  border: 1px solid var(--app-border);
  border-radius: var(--radius-lg, 14px);
  background: var(--app-surface-2);
  font-size: 14px;
  color: var(--app-ink);
}
.cycle-edit-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.cycle-select {
  width: 96px;
}
.cycle-note {
  margin: 0;
  font-size: 12.5px;
  color: var(--app-muted);
}
.cycle-error {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--q-negative);
}
.cycle-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.cycle-cancel {
  color: var(--app-muted);
}
.tabular {
  font-variant-numeric: tabular-nums;
}
</style>
