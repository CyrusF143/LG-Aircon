<script setup>
import { RouterLink } from 'vue-router'
import { ArrowUpRight } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'
import { Figure, Skeleton, tone as toneOf } from 'src/components/ui'

/** A tile that links to another section, with an optional figure. */
const props = defineProps({
  to: { type: [String, Object], required: true },
  label: { type: String, required: true },
  icon: { type: [Object, Function], required: true },
  tone: { type: String, default: 'brand' },
  value: { type: String, default: '' },
  unit: { type: String, default: '' },
  unitFirst: Boolean,
  caption: { type: String, default: '' },
  loading: Boolean,
  class: { type: [String, Array, Object], default: '' },
})
</script>

<template>
  <RouterLink
    :to="to"
    :class="cn('panel focus-ring group flex flex-col gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-xl sm:p-5', props.class)"
  >
    <div class="flex items-center justify-between gap-2">
      <span class="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
        <span :class="cn('flex size-8 items-center justify-center rounded-xl', toneOf(tone).tile)">
          <component :is="icon" class="size-4" aria-hidden="true" />
        </span>
        {{ label }}
      </span>
      <ArrowUpRight class="size-4 text-slate-300 transition group-hover:text-blue-500" aria-hidden="true" />
    </div>
    <template v-if="loading">
      <Skeleton class="h-7 w-28" />
      <Skeleton class="h-3.5 w-36" />
    </template>
    <template v-else>
      <Figure v-if="value" :value="value" :unit="unit" :unit-first="unitFirst" class="text-2xl font-semibold" />
      <p v-if="caption" class="text-sm text-slate-500">{{ caption }}</p>
      <slot />
    </template>
  </RouterLink>
</template>
