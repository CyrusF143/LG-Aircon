<script setup>
import { Inbox } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'

/** Nothing to show yet: icon, one-line title, optional sentence and action slot. */
const props = defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  icon: { type: [Object, Function], default: () => Inbox },
  class: { type: [String, Array, Object], default: '' },
})
</script>

<template>
  <div :class="cn('flex flex-col items-center justify-center px-6 py-10 text-center', props.class)">
    <div class="flex size-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 ring-1 ring-sky-100">
      <component :is="icon" class="size-7" aria-hidden="true" />
    </div>
    <p class="mt-4 text-base font-semibold text-ink">{{ title }}</p>
    <p v-if="description" class="mt-1 max-w-sm text-sm text-slate-500">{{ description }}</p>
    <div v-if="$slots.default" class="mt-5 flex flex-wrap justify-center gap-2">
      <slot />
    </div>
  </div>
</template>
