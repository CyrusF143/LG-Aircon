import { auth } from 'src/services/firebase'
import { useAuthStore } from 'src/stores/authStore'

// The signed-in user's LG PAT credentials, loaded once per user. Several
// panels on a page ask for them at once, so they share one request.
let cache = { uid: null, promise: null }

/** Forget the cached credentials (sign-out, or a new PAT was saved). */
export function clearLgCredentials() {
  cache = { uid: null, promise: null }
}

/** { patToken, country }. Throws (kind 'auth') when none are saved. */
export async function getLgCredentials() {
  await auth.authStateReady()
  const uid = auth.currentUser?.uid
  if (!uid) throw Object.assign(new Error('Please sign in again'), { kind: 'auth' })
  if (cache.uid !== uid || !cache.promise) {
    const authStore = useAuthStore()
    cache = { uid, promise: authStore.loadCredentials() }
    cache.promise.catch(() => clearLgCredentials())
  }
  const credentials = await cache.promise
  if (!credentials?.patToken) {
    clearLgCredentials()
    throw Object.assign(new Error('Add your LG ThinQ token to continue.'), { kind: 'auth' })
  }
  return credentials
}
