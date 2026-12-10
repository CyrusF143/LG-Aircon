import { computed, ref } from 'vue'
import { lgAccountApi } from 'src/services/acEnergyApi'

// Shared LG account connection status, for the "needs attention" dot on the
// More tab / Device nav item. Loaded once per session; refresh() after changes.
const status = ref(null)
const failed = ref(false)
const loading = ref(false)
let pending = null

function load() {
  pending ??= (async () => {
    loading.value = true
    try {
      status.value = await lgAccountApi.status()
      failed.value = false
    } catch {
      failed.value = true // server asleep or offline: no dot; pages show a retry
    } finally {
      loading.value = false
      pending = null
    }
  })()
  return pending
}

export function useLgStatus() {
  if (!status.value && !failed.value && !pending) load()
  const needsAttention = computed(() => {
    const s = status.value
    return !!s?.isOwner && (s.state === 'needs_reconnect' || s.state === 'paused')
  })
  return { status, failed, loading, needsAttention, refresh: load }
}
