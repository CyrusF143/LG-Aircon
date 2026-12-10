import { computed, toValue, watch } from 'vue'
import { acEnergyApi } from 'src/services/acEnergyApi'
import { summarizeHours } from 'src/lib/energy'
import { useRequest } from './useRequest'

/**
 * One day's 24 hours from our server (LG live, else saved copy / recorder).
 * `date`: ref or getter of "YYYY-MM-DD"; null skips loading.
 */
export function useHourlyEnergy(date) {
  const { data: day, error, loading, run } = useRequest(async (d) => (d ? acEnergyApi.hourly(d) : null), { keep: false })
  const refresh = () => run(toValue(date))
  watch(() => toValue(date), (d) => run(d), { immediate: true })
  const summary = computed(() => (day.value ? summarizeHours(day.value) : null))
  return { day, summary, error, loading, refresh }
}
