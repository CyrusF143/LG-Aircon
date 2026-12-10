import { onMounted } from 'vue'
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { auth, firestore } from 'src/services/firebase'
import { useRequest } from './useRequest'

/**
 * The most recent saved bill record (users/{uid}/bills, newest savedAt), or
 * null. Its `ratePerKwh` prices today's use on the dashboard.
 */
export function useLastBill() {
  const { data: bill, error, loading, run } = useRequest(async () => {
    await auth.authStateReady()
    const uid = auth.currentUser?.uid
    if (!uid) return null
    const snap = await getDocs(query(collection(firestore, 'users', uid, 'bills'), orderBy('savedAt', 'desc'), limit(1)))
    return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() }
  })
  onMounted(run)
  return { bill, error, loading, refresh: run }
}
