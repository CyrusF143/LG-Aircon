import { ref } from 'vue'
import { onAuthStateChanged } from 'firebase/auth'
import { get, ref as dbRef, set } from 'firebase/database'
import { auth, db } from 'src/boot/firebase'
import { getThemePreference, setThemePreference } from 'src/boot/theme'

// One shared theme choice for every toggle (account menu, More sheet,
// Settings, sign-in). Saved in LocalStorage (boot/theme.js) so it applies
// before sign-in finishes, and in RTDB users/{uid}/settings/theme so it
// follows the account to other browsers.
const mode = ref(null)
const isTheme = (v) => v === 'light' || v === 'dark' || v === 'auto'
const themePath = (uid) => `users/${uid}/settings/theme`

let syncedUid = null // whose account theme has been loaded
let changedSince = false // picked on this page since that account signed in

function applyLocal(m) {
  mode.value = m
  setThemePreference(m)
}

function saveToAccount(m) {
  const uid = auth.currentUser?.uid
  if (!uid) return
  set(dbRef(db, themePath(uid)), m).catch((err) => console.warn("Couldn't save the theme to your account", err))
}

/**
 * Keep the theme in step with the signed-in account (called once from
 * boot/themeSync.js): on sign-in, the account's theme wins; an account
 * without one gets this browser's choice.
 */
export function startThemeSync() {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      syncedUid = null
      return
    }
    if (user.uid === syncedUid) return
    syncedUid = user.uid
    changedSince = false
    try {
      const saved = (await get(dbRef(db, themePath(user.uid)))).val()
      if (changedSince || auth.currentUser?.uid !== user.uid) return
      if (isTheme(saved)) {
        if (saved !== getThemePreference()) applyLocal(saved)
      } else {
        saveToAccount(getThemePreference())
      }
    } catch (err) {
      console.warn("Couldn't load the theme from your account", err)
    }
  })
}

/** 'light' | 'dark' | 'auto' */
export function useTheme() {
  if (mode.value === null) mode.value = getThemePreference()
  const setMode = (m) => {
    changedSince = true
    applyLocal(m)
    saveToAccount(m)
  }
  return { mode, setMode }
}
