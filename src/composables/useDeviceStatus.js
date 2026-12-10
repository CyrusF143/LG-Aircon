import { computed, onBeforeUnmount, ref } from 'vue'
import { useDeviceStore } from 'src/stores/deviceStore'
import { lgThinqApi } from 'src/services/lgThinqApi'
import { describeState } from 'src/lib/device'
import { getLgCredentials } from './useLgCredentials'
import { useRequest } from './useRequest'

/**
 * Live state of the selected device, refreshed every `interval` ms while the
 * tab is visible (and right away when the tab comes back after a while).
 */
export function useDeviceStatus({ interval = 60_000 } = {}) {
  const deviceStore = useDeviceStore()
  const updatedAt = ref(null)

  const { data: raw, error, loading, run } = useRequest(async () => {
    const id = deviceStore.selectedDevice?.deviceId
    if (!id) return null
    const state = await lgThinqApi.deviceState(await getLgCredentials(), id)
    updatedAt.value = Date.now()
    return state
  })

  const visible = () => document.visibilityState === 'visible'
  const timer = setInterval(() => visible() && run(), interval)
  const onVisibility = () => {
    if (visible() && (!updatedAt.value || Date.now() - updatedAt.value > interval)) run()
  }
  document.addEventListener('visibilitychange', onVisibility)
  onBeforeUnmount(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
  })
  run()

  const state = computed(() => describeState(raw.value))

  /** For <StatusPill>: tone + label. */
  const pill = computed(() => {
    if (error.value && !state.value) {
      return error.value.kind === 'auth'
        ? { tone: 'negative', label: 'Token rejected' }
        : { tone: 'warning', label: "Can't reach LG" }
    }
    if (!state.value) return null
    if (state.value.power === true) return { tone: 'positive', label: 'Running', pulse: true }
    if (state.value.power === false) return { tone: 'neutral', label: 'Off' }
    return { tone: 'neutral', label: 'Unknown' }
  })

  return { raw, state, pill, error, loading, updatedAt, refresh: run }
}
