<script setup>
import { cn } from 'src/lib/utils'

/** Big number with a smaller muted unit beside it, e.g. 12.30 kWh. */
const props = defineProps({
  value: { type: [String, Number], required: true },
  unit: { type: String, default: '' },
  /** Put the unit before the value (₱). */
  unitFirst: Boolean,
  class: { type: [String, Array, Object], default: 'text-3xl font-semibold' },
})
</script>

<template>
  <span :class="cn('inline-flex items-baseline gap-1 tabular-nums tracking-tight text-ink', props.class)">
    <span v-if="unit && unitFirst" class="text-[0.6em] font-medium tracking-normal text-slate-500">{{ unit }}</span>
    <span>{{ value }}</span>
    <span v-if="unit && !unitFirst" class="text-[0.5em] font-medium tracking-normal text-slate-500">{{ unit }}</span>
  </span>
</template>
