<template>
  <div class="theme-toggle" role="radiogroup" aria-label="Theme">
    <button
      v-for="o in OPTIONS"
      :key="o.value"
      type="button"
      role="radio"
      class="theme-opt"
      :class="{ 'theme-opt--on': mode === o.value, 'theme-opt--text': withText }"
      :aria-checked="mode === o.value ? 'true' : 'false'"
      :aria-label="o.label"
      @click="setMode(o.value)"
    >
      <q-icon :name="o.icon" size="18px" />
      <span v-if="withText">{{ o.label }}</span>
      <q-tooltip v-if="!withText">{{ o.label }}</q-tooltip>
    </button>
  </div>
</template>

<script setup>
import { useTheme } from 'src/composables/useTheme'

// Light / Dark / System theme switch. Icons only unless `withText`.
defineProps({ withText: { type: Boolean, default: false } })

const OPTIONS = [
  { value: 'light', label: 'Light', icon: 'light_mode' },
  { value: 'dark', label: 'Dark', icon: 'dark_mode' },
  { value: 'auto', label: 'System', icon: 'computer' },
]
const { mode, setMode } = useTheme()
</script>

<style scoped>
.theme-toggle {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: 12px;
  background: var(--app-surface-3);
}
.theme-opt {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 30px;
  min-width: 32px;
  padding: 0 7px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--app-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 550;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, box-shadow 0.15s;
}
.theme-opt--text {
  padding: 0 12px;
}
.theme-opt:hover {
  color: var(--app-ink);
}
.theme-opt--on {
  background: var(--app-surface);
  color: var(--app-ink);
  box-shadow: 0 1px 3px var(--app-shadow-sm);
}
</style>
