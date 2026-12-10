<script setup>
import { computed } from 'vue'
import { cn } from 'src/lib/utils'
import Figure from './Figure.vue'
import Skeleton from './Skeleton.vue'
import { tone as toneOf } from './tones'

/**
 * One KPI: label + icon tile, a big figure, and an optional caption.
 * Default slot goes under the caption (e.g. a sparkline).
 */
const props = defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '' },
  unit: { type: String, default: '' },
  unitFirst: Boolean,
  caption: { type: String, default: '' },
  icon: { type: [Object, Function], default: null },
  tone: { type: String, default: 'neutral' },
  loading: Boolean,
  class: { type: [String, Array, Object], default: '' },
})

const t = computed(() => toneOf(props.tone))
</script>

<template>
  <div :class="cn('panel flex flex-col gap-3 p-4 sm:p-5', props.class)">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-medium uppercase tracking-wide text-slate-500">{{ label }}</span>
      <span v-if="icon" :class="cn('flex size-8 items-center justify-center rounded-xl', t.tile)">
        <component :is="icon" class="size-4" aria-hidden="true" />
      </span>
    </div>
    <template v-if="loading">
      <Skeleton class="h-8 w-28" />
      <Skeleton class="h-3.5 w-20" />
    </template>
    <template v-else>
      <Figure :value="value" :unit="unit" :unit-first="unitFirst" class="text-3xl font-semibold" />
      <p v-if="caption" class="text-xs text-slate-500">{{ caption }}</p>
    </template>
    <slot />
  </div>
</template>
