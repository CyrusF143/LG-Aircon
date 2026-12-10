import { auth } from 'src/services/firebase'
import { useAuthStore } from 'src/stores/authStore'
import { useDeviceStore } from 'src/stores/deviceStore'
import { clearLgCredentials } from 'src/composables/useLgCredentials'

// Whether the signed-in user has saved LG PAT credentials, cached per user so
// navigation doesn't hit the database every time.
let cache = { uid: null, has: false }

export function clearCredentialsCache() {
  cache = { uid: null, has: false }
  clearLgCredentials()
}

/** After setup saves a PAT, so the next navigation doesn't bounce back to /login. */
export function markCredentialsSaved(uid) {
  cache = { uid, has: true }
  clearLgCredentials()
}

async function hasCredentials(user) {
  if (cache.uid === user.uid && cache.has) return true
  const authStore = useAuthStore()
  const credentials = await authStore.loadCredentials()
  const has = !!(credentials?.patToken && credentials?.country)
  cache = { uid: user.uid, has }
  return has
}

/**
 * Route access, from route meta:
 * - `public`: no sign-in needed (/login).
 * - otherwise signed in, with saved PAT credentials (else /login, which runs setup).
 * - `requiresDevice`: a device must be chosen (else /devices).
 */
export async function accessGuard(to) {
  if (to.meta.public) return true

  await auth.authStateReady()
  const user = auth.currentUser
  if (!user) {
    return { path: '/login', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } }
  }

  const authStore = useAuthStore()
  if (!authStore.user) authStore.setUser(user)

  try {
    if (!(await hasCredentials(user))) return { path: '/login' }
  } catch {
    // Database unreachable: let the page load and show its own error.
  }

  if (to.meta.requiresDevice && !useDeviceStore().selectedDevice) return { path: '/devices' }
  return true
}
