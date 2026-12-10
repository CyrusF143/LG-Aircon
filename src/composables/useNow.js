import { onBeforeUnmount, ref } from 'vue'

/** Current time in ms, updated every `interval` ms (for "5 min ago" labels). */
export function useNow(interval = 30_000) {
  const now = ref(Date.now())
  const id = setInterval(() => (now.value = Date.now()), interval)
  onBeforeUnmount(() => clearInterval(id))
  return now
}
