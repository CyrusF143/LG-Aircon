<template>
  <div class="range-field" role="group" :aria-label="ariaLabel">
    <q-btn
      flat
      round
      dense
      icon="chevron_left"
      class="range-step"
      :disable="!canPrev"
      :aria-label="`Previous ${unit}`"
      @click="$emit('step', -1)"
    />
    <q-btn flat no-caps class="range-btn" icon="calendar_month" :label="label" :aria-label="`${ariaLabel}: ${label}. Change`">
      <q-popup-proxy ref="popup" no-route-dismiss :breakpoint="600" transition-show="scale" transition-hide="scale">
        <div class="range-popup">
          <slot :close="close" />
          <div class="range-popup-foot">
            <span class="text-faint">{{ hint }}</span>
            <q-space />
            <q-btn v-close-popup flat no-caps color="primary" label="Done" />
          </div>
        </div>
      </q-popup-proxy>
    </q-btn>
    <q-btn
      flat
      round
      dense
      icon="chevron_right"
      class="range-step"
      :disable="!canNext"
      :aria-label="`Next ${unit}`"
      @click="$emit('step', 1)"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'

/** ‹ [date label ▾] › — a date / range button with previous and next steps. */
defineProps({
  label: { type: String, required: true },
  ariaLabel: { type: String, default: 'Dates' },
  /** For the arrow labels: "day", "period" … */
  unit: { type: String, default: 'period' },
  hint: { type: String, default: '' },
  canPrev: { type: Boolean, default: true },
  canNext: { type: Boolean, default: true },
})
defineEmits(['step'])

const popup = ref(null)
const close = () => popup.value?.hide()
</script>

<style scoped>
.range-field {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-md);
  background: var(--app-surface);
  border: 1px solid var(--app-border-strong);
  box-shadow: 0 1px 2px var(--app-shadow-sm);
}
.range-step {
  color: var(--app-muted);
}
.range-btn {
  color: var(--app-ink);
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 10px;
  min-width: 0;
}
.range-btn :deep(.q-btn__content) {
  flex-wrap: nowrap;
  white-space: nowrap;
}
.range-popup {
  background: var(--app-surface);
  border-radius: var(--radius-lg);
  padding: 8px;
}
.range-popup-foot {
  display: flex;
  align-items: center;
  padding: 4px 8px 2px;
  font-size: 12px;
}
</style>
