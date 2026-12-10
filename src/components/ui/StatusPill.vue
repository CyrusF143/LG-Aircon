<script setup>
import { computed } from 'vue'
import { cn } from 'src/lib/utils'

/**
 * Small status chip with a dot. `live` and `running` pulse.
 * status: live | running | paused | stale | off | offline | error
 */
const props = defineProps({
  status: { type: String, required: true },
  label: { type: String, default: '' },
  class: { type: [String, Array, Object], default: '' },
})

const STYLES = {
  live: { pill: 'bg-emerald-50 text-emerald-700 ring-emerald-100', dot: 'bg-emerald-500 text-emerald-500', pulse: true, label: 'Live' },
  running: { pill: 'bg-emerald-50 text-emerald-700 ring-emerald-100', dot: 'bg-emerald-500 text-emerald-500', pulse: true, label: 'Running' },
  paused: { pill: 'bg-amber-50 text-amber-700 ring-amber-100', dot: 'bg-amber-500', label: 'Paused' },
  stale: { pill: 'bg-amber-50 text-amber-700 ring-amber-100', dot: 'bg-amber-500', label: 'Stale' },
  off: { pill: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400', label: 'Off' },
  offline: { pill: 'bg-red-50 text-red-700 ring-red-100', dot: 'bg-red-500', label: 'Offline' },
  error: { pill: 'bg-red-50 text-red-700 ring-red-100', dot: 'bg-red-500', label: 'Error' },
}

const s = computed(() => STYLES[props.status] || STYLES.off)
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset',
        s.pill,
        props.class,
      )
    "
  >
    <span :class="cn('size-1.5 rounded-full', s.dot, s.pulse && 'live-pulse')" aria-hidden="true" />
    {{ label || s.label }}
  </span>
</template>
