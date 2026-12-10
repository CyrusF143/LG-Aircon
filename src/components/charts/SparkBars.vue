<script setup>
import { computed } from 'vue'
import { cn } from 'src/lib/utils'

/** Tiny bar sparkline (decorative; the numbers are shown elsewhere). */
const props = defineProps({
  /** Numbers; null = no data (drawn as a faint stub). */
  values: { type: Array, required: true },
  class: { type: [String, Array, Object], default: 'h-8 w-full' },
})

const max = computed(() => Math.max(0, ...props.values.map((v) => v || 0)))
const n = computed(() => Math.max(1, props.values.length))
const bars = computed(() =>
  props.values.map((v, i) => {
    const h = max.value > 0 && v > 0 ? Math.max(4, (v / max.value) * 100) : 2
    return { x: (i / n.value) * 100, w: (100 / n.value) * 0.7, h, none: v == null }
  }),
)
</script>

<template>
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" :class="cn('block', props.class)">
    <rect
      v-for="(b, i) in bars"
      :key="i"
      :x="b.x"
      :y="100 - b.h"
      :width="b.w"
      :height="b.h"
      rx="1"
      :class="b.none ? 'fill-slate-200' : 'fill-energy/80'"
    />
  </svg>
</template>
