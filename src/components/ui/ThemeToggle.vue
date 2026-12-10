<script setup>
import { Monitor, Moon, Sun } from 'lucide-vue-next'
import { useTheme } from 'src/composables/useTheme'
import SegmentedControl from './SegmentedControl.vue'

defineProps({ iconOnly: { type: Boolean, default: true }, size: { type: String, default: 'sm' } })

const { mode } = useTheme()
const options = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]
</script>

<template>
  <SegmentedControl v-model="mode" :options="options" label="Theme" :icon-only="iconOnly" :size="size" />
</template>
