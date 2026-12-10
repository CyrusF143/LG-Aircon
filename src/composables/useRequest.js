import { ref, shallowRef } from 'vue'

/**
 * Run an async loader and keep { data, error, loading }. Only the latest call
 * may write its result, so a slow old answer never replaces a newer one.
 * `keep`: keep the previous data while reloading (no flash back to skeletons).
 */
export function useRequest(loader, { keep = true } = {}) {
  const data = shallowRef(null)
  const error = shallowRef(null) // Error with optional .kind
  const loading = ref(false)
  let seq = 0

  async function run(...args) {
    const id = ++seq
    loading.value = true
    error.value = null
    if (!keep) data.value = null
    try {
      const result = await loader(...args)
      if (id === seq) data.value = result
      return result
    } catch (err) {
      if (id === seq) {
        error.value = err instanceof Error ? err : new Error(String(err))
        if (!keep) data.value = null
      }
    } finally {
      if (id === seq) loading.value = false
    }
  }

  return { data, error, loading, run }
}
