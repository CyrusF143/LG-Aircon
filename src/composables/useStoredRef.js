import { ref, watch } from 'vue'
import { LocalStorage } from 'quasar'

/** A ref saved in LocalStorage under `key` (e.g. a chart/table choice). */
export function useStoredRef(key, fallback, allowed = null) {
  const saved = LocalStorage.getItem(key)
  const value = ref(saved != null && (!allowed || allowed.includes(saved)) ? saved : fallback)
  watch(value, (v) => LocalStorage.set(key, v))
  return value
}
