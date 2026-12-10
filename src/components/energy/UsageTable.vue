<template>
  <div class="usage-table" role="table" :aria-label="ariaLabel" :style="{ maxHeight: `${maxHeight}px` }">
    <component
      :is="selectable ? 'button' : 'div'"
      v-for="r in rows"
      :key="r.key"
      :type="selectable ? 'button' : undefined"
      class="usage-row"
      :class="{ 'usage-row--link': selectable }"
      role="row"
      :title="selectable ? selectLabel : undefined"
      @click="selectable && $emit('select', r)"
    >
      <span class="usage-when" role="cell">{{ r.label }}</span>
      <span class="usage-bar" role="cell" aria-hidden="true">
        <span
          class="usage-bar-fill"
          :class="{ 'usage-bar-fill--estimate': r.estimate }"
          :style="{ width: `${max > 0 ? ((r.value || 0) / max) * 100 : 0}%` }"
        />
      </span>
      <span v-if="r.note" class="usage-source" role="cell">{{ r.note }}</span>
      <span class="usage-value" role="cell" :class="{ 'text-faint': !(r.value > 0) }">
        {{ r.value == null ? 'No data' : `${fmtNumber(r.value, 2)} kWh` }}
      </span>
      <q-icon v-if="selectable" name="chevron_right" size="18px" class="usage-chevron" />
    </component>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { fmtNumber } from 'src/lib/format'

// Rows of kWh with an inline bar: [{ key, label, value (kWh | null), estimate?, note? }].
const props = defineProps({
  rows: { type: Array, required: true },
  ariaLabel: { type: String, default: 'Energy use' },
  selectable: { type: Boolean, default: false },
  selectLabel: { type: String, default: 'Show by hour' },
  /** Taller lists scroll inside this height. */
  maxHeight: { type: Number, default: 440 },
})
defineEmits(['select'])

const max = computed(() => Math.max(0, ...props.rows.map((r) => r.value || 0)))
</script>

<style scoped>
.usage-table {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  margin: 0 -8px;
}
.usage-row {
  display: grid;
  grid-template-columns: minmax(110px, 170px) 1fr auto auto;
  align-items: center;
  gap: 14px;
  padding: 9px 8px;
  border: 0;
  border-bottom: 1px solid var(--app-border);
  background: transparent;
  font: inherit;
  color: inherit;
  text-align: left;
  width: 100%;
}
.usage-row:last-child {
  border-bottom: 0;
}
.usage-row--link {
  cursor: pointer;
  border-radius: var(--radius-sm);
}
.usage-row--link:hover {
  background: var(--app-surface-2);
}
.usage-when {
  font-size: 13.5px;
  font-weight: 550;
  color: var(--app-ink);
  white-space: nowrap;
}
.usage-bar {
  height: 8px;
  border-radius: 999px;
  background: var(--app-surface-3);
  overflow: hidden;
}
.usage-bar-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--tone-energy);
  transition: width 0.5s var(--ease-out);
}
.usage-bar-fill--estimate {
  background: var(--tone-estimate);
}
.usage-source {
  font-size: 12px;
  color: var(--app-faint);
  white-space: nowrap;
}
.usage-value {
  font-size: 13.5px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  text-align: right;
  min-width: 78px;
  color: var(--app-ink);
}
.usage-chevron {
  color: var(--app-faint);
}
@media (max-width: 599px) {
  .usage-row {
    grid-template-columns: 1fr auto;
    gap: 6px 12px;
  }
  .usage-bar {
    grid-column: 1 / -1;
    grid-row: 2;
  }
  .usage-source,
  .usage-chevron {
    display: none;
  }
}
</style>
