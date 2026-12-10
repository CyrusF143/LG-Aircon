<script setup>
import { cn } from 'src/lib/utils'

/** Page title row: title, optional subtitle, actions on the right (wrap below on phones). */
const props = defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  class: { type: [String, Array, Object], default: '' },
})
</script>

<template>
  <div :class="cn('mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', props.class)">
    <div class="min-w-0">
      <h1 class="text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">{{ title }}</h1>
      <p v-if="subtitle || $slots.subtitle" class="mt-1 text-sm text-slate-500">
        <slot name="subtitle">{{ subtitle }}</slot>
      </p>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>
