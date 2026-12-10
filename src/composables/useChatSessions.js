import { ref } from 'vue'
import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, updateDoc } from 'firebase/firestore'
import { auth, firestore } from 'src/services/firebase'

// Saved AI chats (Firestore users/{uid}/aiChats): { messages: [{ role: 'user'|'model', text }],
// preview, period, deviceName, savedAt, summary? (older sessions only) }.
export function useChatSessions() {
  const sessions = ref([])
  const loaded = ref(false)
  const loading = ref(false)
  const error = ref(null)

  async function col() {
    await auth.authStateReady()
    const uid = auth.currentUser?.uid
    if (!uid) throw new Error('Please sign in again')
    return collection(firestore, 'users', uid, 'aiChats')
  }

  async function load() {
    loading.value = true
    try {
      const snap = await getDocs(query(await col(), orderBy('savedAt', 'desc')))
      sessions.value = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      loaded.value = true
      error.value = null
    } catch (err) {
      error.value = err
    } finally {
      loading.value = false
    }
  }

  /** Create (no id) or update a session. Returns its id. */
  async function save(id, data) {
    const c = await col()
    if (id) {
      await updateDoc(doc(c, id), data)
    } else {
      id = (await addDoc(c, data)).id
    }
    await load()
    return id
  }

  async function remove(id) {
    await deleteDoc(doc(await col(), id))
    sessions.value = sessions.value.filter((s) => s.id !== id)
  }

  return { sessions, loaded, loading, error, load, save, remove }
}
