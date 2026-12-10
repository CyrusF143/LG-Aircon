<script setup>
import { cn } from 'src/lib/utils'

/** Placeholder shaped like the content that is loading. Size it with classes. */
const props = defineProps({ class: { type: [String, Array, Object], default: '' } })
</script>

<template>
  <div
    aria-hidden="true"
    :class="
      cn(
        'animate-shimmer rounded-lg bg-[length:200%_100%] bg-gradient-to-r from-slate-100 via-slate-200/70 to-slate-100',
        props.class,
      )
    "
  />
</template>
