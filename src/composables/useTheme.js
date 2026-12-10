import { computed, ref, watchEffect } from 'vue'
import { usePreferredDark, useStorage } from '@vueuse/core'

// Module-level state: one theme for the whole app.
const mode = useStorage('aircon-theme', 'system') // 'light' | 'dark' | 'system'
const prefersDark = usePreferredDark()
// Legacy Quasar pages have hard-coded light styles, so dark mode is applied
// only on routes marked `meta.newUi` (set from App.vue). See plan §10.1.
const enabled = ref(false)

const isDark = computed(() => (mode.value === 'system' ? prefersDark.value : mode.value === 'dark'))

let started = false
function start() {
  if (started || typeof document === 'undefined') return
  started = true
  watchEffect(() => {
    const html = document.documentElement
    // `new-ui` scopes Quasar-collision fixes in app.css to redesigned routes.
    html.classList.toggle('new-ui', enabled.value)
    html.classList.toggle('dark', enabled.value && isDark.value)
  })
}

/** Light / Dark / System theme, persisted in localStorage. */
export function useTheme() {
  start()
  return {
    /** 'light' | 'dark' | 'system' */
    mode,
    /** Whether dark colours are showing right now. */
    isDark: computed(() => enabled.value && isDark.value),
    setMode: (m) => (mode.value = m),
    /** Called by App.vue with the current route's `meta.newUi`. */
    setEnabled: (on) => (enabled.value = !!on),
  }
}
