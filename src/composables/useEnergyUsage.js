import { computed, toValue, watch } from 'vue'
import { useDeviceStore } from 'src/stores/deviceStore'
import { lgThinqApi } from 'src/services/lgThinqApi'
import { parseUsage, summarizeSeries } from 'src/lib/energy'
import { getLgCredentials } from './useLgCredentials'
import { useRequest } from './useRequest'

/**
 * Daily or monthly energy for the selected device, from LG's PAT API.
 * `params`: ref or getter of { period: 'DAILY' | 'MONTHLY', startDate, endDate }
 * (YYYYMMDD / YYYYMM); null skips loading.
 */
export function useEnergyUsage(params) {
  const deviceStore = useDeviceStore()
  const { data: points, error, loading, run } = useRequest(async (p) => {
    const id = deviceStore.selectedDevice?.deviceId
    if (!p || !id) return null
    return parseUsage(await lgThinqApi.energyUsage(await getLgCredentials(), id, p))
  })
  const key = () => {
    const p = toValue(params)
    return p ? `${p.period}:${p.startDate}:${p.endDate}` : ''
  }
  watch(key, () => run(toValue(params)), { immediate: true })
  const summary = computed(() => (points.value ? summarizeSeries(points.value) : null))
  return { points, summary, error, loading, refresh: () => run(toValue(params)) }
}
