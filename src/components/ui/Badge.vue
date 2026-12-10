<script setup>
import { cn } from 'src/lib/utils'

/** Small label. variant: neutral | info | success | warning | danger | brand */
const props = defineProps({
  variant: { type: String, default: 'neutral' },
  class: { type: [String, Array, Object], default: '' },
})

const VARIANTS = {
  neutral: 'bg-slate-100 text-slate-700',
  info: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-100',
  success: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100',
  warning: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-100',
  danger: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-100',
  brand: 'bg-blue-600 text-white',
}
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium [&_svg]:size-3',
        VARIANTS[variant] || VARIANTS.neutral,
        props.class,
      )
    "
  >
    <slot />
  </span>
</template>
