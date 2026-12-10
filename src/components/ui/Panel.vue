<script setup>
import { cn } from 'src/lib/utils'

/**
 * The shared surface for every panel on a page. Optional header with title,
 * description and an actions slot.
 */
const props = defineProps({
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  /** Element for the title, so pages can keep a proper heading order. */
  titleAs: { type: String, default: 'h2' },
  padding: { type: String, default: 'p-5 sm:p-6' },
  class: { type: [String, Array, Object], default: '' },
})
</script>

<template>
  <section :class="cn('panel', padding, props.class)">
    <header v-if="title || $slots.title || $slots.actions" class="mb-4 flex items-start justify-between gap-3">
      <div class="min-w-0">
        <component :is="titleAs" class="text-base font-semibold tracking-tight text-ink">
          <slot name="title">{{ title }}</slot>
        </component>
        <p v-if="description" class="mt-0.5 text-sm text-slate-500">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-1">
        <slot name="actions" />
      </div>
    </header>
    <slot />
  </section>
</template>
