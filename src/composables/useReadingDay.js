import { computed, ref } from 'vue'
import { get, ref as dbRef, set } from 'firebase/database'
import { auth, db } from 'src/boot/firebase'
import { isReadingDay } from 'src/lib/cycle'

// The day of the month the meter is read (RTDB users/{uid}/billing/readingDay).
// Loaded once per session; shared by every page that uses it.
const saved = ref(undefined) // undefined: not loaded, null: not set
const error = ref(null)
let pending = null
let forUid = null

async function path() {
  await auth.authStateReady()
  const uid = auth.currentUser?.uid
  if (!uid) throw Object.assign(new Error('Please sign in again'), { kind: 'auth' })
  return `users/${uid}/billing/readingDay`
}

function load() {
  pending ??= (async () => {
    try {
      const p = await path()
      forUid = auth.currentUser.uid
      const v = (await get(dbRef(db, p))).val()
      saved.value = isReadingDay(v) ? v : null
      error.value = null
    } catch (err) {
      error.value = err
      saved.value = null
    } finally {
      pending = null
    }
  })()
  return pending
}

/**
 * The reading day, saved by the user or, failing that, taken from the end
 * date of the newest saved bill (`newestBillEnd`, "YYYY-MM-DD" or null).
 */
export function useReadingDay(newestBillEnd) {
  if (saved.value !== undefined && auth.currentUser && auth.currentUser.uid !== forUid) saved.value = undefined
  if (saved.value === undefined && !pending) load()

  const fromBills = computed(() => {
    const end = newestBillEnd?.value
    return end ? Number(end.slice(8, 10)) : null
  })
  const readingDay = computed(() => saved.value ?? fromBills.value ?? null)
  const source = computed(() => (saved.value != null ? 'setting' : fromBills.value != null ? 'bills' : null))

  /** Save a reading day (1–31), or null to clear it. */
  async function save(day) {
    if (day !== null && !isReadingDay(day)) throw new Error('The reading day must be a day of the month (1–31).')
    await set(dbRef(db, await path()), day)
    saved.value = day
  }

  return { readingDay, source, loaded: computed(() => saved.value !== undefined), error, save }
}
