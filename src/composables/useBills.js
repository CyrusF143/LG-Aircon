import { computed, onMounted } from 'vue'
import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query } from 'firebase/firestore'
import { auth, firestore } from 'src/services/firebase'
import { billTotals } from 'src/lib/bills'
import { useRequest } from './useRequest'

async function billsRef() {
  await auth.authStateReady()
  const uid = auth.currentUser?.uid
  if (!uid) throw Object.assign(new Error('Please sign in again'), { kind: 'auth' })
  return collection(firestore, 'users', uid, 'bills')
}

/** Save one bill record (see lib/bills.js billRecord). Returns its id. */
export async function saveBill(record) {
  const ref = await addDoc(await billsRef(), record)
  return ref.id
}

/** All saved bills, newest first, with delete. */
export function useBills() {
  const { data, error, loading, run } = useRequest(async () => {
    const snap = await getDocs(query(await billsRef(), orderBy('savedAt', 'desc')))
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
  })
  onMounted(run)

  async function remove(id) {
    const col = await billsRef()
    await deleteDoc(doc(col, id))
    data.value = (data.value || []).filter((b) => b.id !== id)
  }

  const bills = computed(() => data.value || [])
  const totals = computed(() => billTotals(bills.value))
  return { bills, totals, loaded: computed(() => data.value != null), error, loading, refresh: run, remove }
}
