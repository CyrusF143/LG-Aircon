import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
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

  const visibility = useDocumentVisibility()
  const { pause } = useIntervalFn(() => visibility.value === 'visible' && run(), interval)
  watch(visibility, (v) => {
    if (v === 'visible' && (!updatedAt.value || Date.now() - updatedAt.value > interval)) run()
  })
  onBeforeUnmount(pause)
  run()

  const state = computed(() => describeState(raw.value))

  /** For <StatusPill>: running | off | offline | error, plus a label. */
  const pill = computed(() => {
    if (error.value && !state.value) {
      return error.value.kind === 'auth' ? { status: 'error', label: 'Token rejected' } : { status: 'offline', label: "Can't reach LG" }
    }
    if (!state.value) return null
    if (state.value.power === true) return { status: 'running', label: 'Running' }
    if (state.value.power === false) return { status: 'off', label: 'Off' }
    return { status: 'off', label: 'Unknown' }
  })

  return { raw, state, pill, error, loading, updatedAt, refresh: run }
}
