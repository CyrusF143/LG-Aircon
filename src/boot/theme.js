import { defineBoot } from '#q-app/wrappers'
import { Dark, LocalStorage } from 'quasar'
import '@fontsource-variable/inter'

export const THEME_KEY = 'app.theme' // 'light' | 'dark' | 'auto'

/** Read the saved theme choice ('auto' = follow the system). */
export function getThemePreference() {
  const saved = LocalStorage.getItem(THEME_KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'auto'
}

/** Apply and save a theme choice. */
export function setThemePreference(pref) {
  const value = pref === 'light' || pref === 'dark' ? pref : 'auto'
  LocalStorage.set(THEME_KEY, value)
  Dark.set(value === 'auto' ? 'auto' : value === 'dark')
}

export default defineBoot(({ app }) => {
  // Plain icon names (e.g. "bolt") render with Material Symbols Outlined.
  // Prefixed names (sym_o_, mdi-, img:, svguse: …) keep Quasar's own handling.
  app.config.globalProperties.$q.iconMapFn = (name) => {
    if (/^[a-z0-9_]+$/.test(name) && !name.startsWith('sym_')) {
      return { cls: 'material-symbols-outlined', content: name }
    }
  }

  const pref = getThemePreference()
  Dark.set(pref === 'auto' ? 'auto' : pref === 'dark')
})
