import { computed, ref } from 'vue'
import { auth } from 'src/services/firebase'
import { useAuthStore } from 'src/stores/authStore'
import { DEFAULT_LOCATION, DEFAULT_MODEL } from 'src/lib/gemini'

// AI settings (RTDB users/{uid}/aiSettings: { apiKey, model, location }),
// shared by Settings → AI and the AI Insights page. Loaded once per session.
const settings = ref(null) // null until loaded
const loading = ref(false)
const error = ref(null)
let pending = null
let forUid = null // whose settings are loaded

async function load() {
  pending ??= (async () => {
    loading.value = true
    try {
      await auth.authStateReady()
      forUid = auth.currentUser?.uid || null
      const s = (await useAuthStore().loadAISettings()) || {}
      settings.value = { apiKey: s.apiKey || '', model: s.model || DEFAULT_MODEL, location: s.location || DEFAULT_LOCATION }
      error.value = null
    } catch (err) {
      error.value = err
    } finally {
      loading.value = false
      pending = null
    }
  })()
  return pending
}

/** Forget the loaded settings (sign-out). */
export function clearAiSettings() {
  settings.value = null
  error.value = null
  forUid = null
}

export function useAiSettings() {
  // Another account signed in since the last load.
  if (settings.value && auth.currentUser && auth.currentUser.uid !== forUid) clearAiSettings()
  if (!settings.value && !pending && !error.value) load()

  async function save(next) {
    const value = { ...settings.value, ...next }
    await useAuthStore().saveAISettings(value)
    settings.value = value
  }

  return {
    settings,
    hasKey: computed(() => !!settings.value?.apiKey),
    loaded: computed(() => !!settings.value),
    loading,
    error,
    reload: load,
    save,
  }
}
