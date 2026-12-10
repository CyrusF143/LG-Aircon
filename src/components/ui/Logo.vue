<script setup>
import { Snowflake } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'

/** Brand mark: gradient tile + "AirCon Monitor" wordmark. */
const props = defineProps({
  size: { type: String, default: 'md' }, // sm | md | lg
  /** 'auto' follows the theme; 'light' is for dark backgrounds (sign-in brand panel). */
  tone: { type: String, default: 'auto' },
  showText: { type: Boolean, default: true },
  class: { type: [String, Array, Object], default: '' },
})

const SIZES = {
  sm: { tile: 'size-8 rounded-lg', icon: 'size-4', text: 'text-sm' },
  md: { tile: 'size-9 rounded-xl', icon: 'size-5', text: 'text-base' },
  lg: { tile: 'size-11 rounded-xl', icon: 'size-6', text: 'text-xl' },
}
</script>

<template>
  <span :class="cn('inline-flex items-center gap-2.5', props.class)">
    <span
      :class="
        cn(
          'flex shrink-0 items-center justify-center bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-blue-600/30',
          SIZES[size].tile,
        )
      "
    >
      <Snowflake :class="SIZES[size].icon" aria-hidden="true" />
    </span>
    <span v-if="showText" :class="cn('whitespace-nowrap leading-tight tracking-tight', SIZES[size].text)">
      <span :class="cn('font-bold', tone === 'light' ? 'text-white' : 'text-ink')">AirCon</span>
      {{ ' ' }}
      <span :class="tone === 'light' ? 'text-white/75' : 'text-slate-500'">Monitor</span>
    </span>
  </span>
</template>
