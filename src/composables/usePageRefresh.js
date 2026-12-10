import { onBeforeUnmount, ref } from 'vue'

// One "Refresh" button in the app header, driven by whichever page registered
// a handler. Pages without a handler hide the button.
const handler = ref(null)
const refreshing = ref(false)
const lastUpdated = ref(null) // ms timestamp

/** Header side: state + trigger. */
export function usePageRefreshState() {
  async function refresh() {
    if (!handler.value || refreshing.value) return
    refreshing.value = true
    try {
      await handler.value()
      lastUpdated.value = Date.now()
    } finally {
      refreshing.value = false
    }
  }
  return { available: handler, refreshing, lastUpdated, refresh }
}

/**
 * Page side: register what Refresh does while this page is mounted.
 * Call `markUpdated()` after the page loads data on its own (polling etc.).
 */
export function usePageRefresh(fn) {
  handler.value = fn
  lastUpdated.value = null
  onBeforeUnmount(() => {
    if (handler.value === fn) handler.value = null
  })
  return { markUpdated: () => (lastUpdated.value = Date.now()), refreshing }
}
