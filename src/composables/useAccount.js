import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { signOut as firebaseSignOut } from 'firebase/auth'
import { auth } from 'src/services/firebase'
import { useAuthStore } from 'src/stores/authStore'
import { useDeviceStore } from 'src/stores/deviceStore'
import { clearCredentialsCache } from 'src/router/guards'
import { clearAiSettings } from './useAiSettings'
import { clearKnowledgeDocs } from './useKnowledgeDocs'

/** The signed-in user for display, and sign-out. */
export function useAccount() {
  const router = useRouter()
  const authStore = useAuthStore()
  const deviceStore = useDeviceStore()

  const user = computed(() => authStore.user || auth.currentUser)
  const name = computed(() => user.value?.displayName || user.value?.email?.split('@')[0] || 'Account')
  const email = computed(() => user.value?.email || '')
  const photoURL = computed(() => user.value?.photoURL || '')
  const initials = computed(() =>
    name.value
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join(''),
  )

  async function signOut() {
    authStore.setUser(null)
    deviceStore.clearDevice()
    clearCredentialsCache()
    clearAiSettings()
    clearKnowledgeDocs()
    await firebaseSignOut(auth).catch(() => {})
    router.replace('/login')
  }

  return { user, name, email, photoURL, initials, signOut }
}
