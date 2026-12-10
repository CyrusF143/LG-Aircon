import { computed, watchEffect } from 'vue'
import { usePreferredDark, useStorage } from '@vueuse/core'

// Module-level state: one theme for the whole app. index.html applies the
// saved theme before the app loads, so a dark page doesn't flash light.
const mode = useStorage('aircon-theme', 'system') // 'light' | 'dark' | 'system'
const prefersDark = usePreferredDark()
const isDark = computed(() => (mode.value === 'system' ? prefersDark.value : mode.value === 'dark'))

let started = false
function start() {
  if (started || typeof document === 'undefined') return
  started = true
  watchEffect(() => document.documentElement.classList.toggle('dark', isDark.value))
}

/** Light / Dark / System theme, persisted in localStorage. */
export function useTheme() {
  start()
  return {
    /** 'light' | 'dark' | 'system' */
    mode,
    /** Whether dark colours are showing right now. */
    isDark,
    setMode: (m) => (mode.value = m),
  }
}
