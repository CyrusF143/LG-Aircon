<script setup>
import { CircleAlert, RefreshCw } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'
import Button from './Button.vue'

/**
 * Something failed. `inline` renders a compact banner for use inside a panel;
 * otherwise a centered block. Emits `retry` when a Retry button is shown.
 */
const props = defineProps({
  title: { type: String, default: "Couldn't load this" },
  message: { type: String, default: '' },
  retryable: { type: Boolean, default: true },
  retrying: Boolean,
  inline: Boolean,
  class: { type: [String, Array, Object], default: '' },
})
defineEmits(['retry'])
</script>

<template>
  <div
    v-if="inline"
    role="alert"
    :class="
      cn(
        'flex items-start gap-3 rounded-2xl bg-red-50 p-3.5 text-sm text-red-800 ring-1 ring-inset ring-red-100',
        props.class,
      )
    "
  >
    <CircleAlert class="mt-0.5 size-4 shrink-0 text-red-500" aria-hidden="true" />
    <div class="min-w-0 flex-1">
      <p class="font-medium">{{ title }}</p>
      <p v-if="message" class="mt-0.5 text-red-700">{{ message }}</p>
    </div>
    <Button v-if="retryable" variant="ghost" size="sm" :loading="retrying" class="-my-1 text-red-700 hover:bg-red-100" @click="$emit('retry')">
      <RefreshCw v-if="!retrying" aria-hidden="true" />Retry
    </Button>
  </div>
  <div v-else role="alert" :class="cn('flex flex-col items-center justify-center px-6 py-10 text-center', props.class)">
    <div class="flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-500 ring-1 ring-red-100">
      <CircleAlert class="size-7" aria-hidden="true" />
    </div>
    <p class="mt-4 text-base font-semibold text-ink">{{ title }}</p>
    <p v-if="message" class="mt-1 max-w-sm text-sm text-slate-500">{{ message }}</p>
    <Button v-if="retryable" variant="outline" class="mt-5" :loading="retrying" @click="$emit('retry')">
      <RefreshCw v-if="!retrying" aria-hidden="true" />Try again
    </Button>
  </div>
</template>
