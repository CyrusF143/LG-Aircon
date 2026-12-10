import { defineStore } from 'pinia';
import { ref } from 'vue';
import { db, auth } from 'src/services/firebase';
import { ref as dbRef, set, get } from 'firebase/database';
import { onAuthStateChanged } from 'firebase/auth';

// Resolves with the current user once Firebase auth is initialized (survives refresh)
const waitForAuth = () => new Promise((resolve) => {
  const unsub = onAuthStateChanged(auth, (user) => {
    unsub();
    resolve(user);
  });
});

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null);

  const setUser = (firebaseUser) => {
    user.value = firebaseUser;
  };

  const saveCredentials = async (patToken, country) => {
    const activeUser = user.value || await waitForAuth();
    if (!activeUser) return;
    await set(dbRef(db, `users/${activeUser.uid}/credentials`), { patToken, country });
  };

  const loadCredentials = async () => {
    const activeUser = user.value || await waitForAuth();
    if (!activeUser) return null;
    if (!user.value) user.value = activeUser;
    const snapshot = await get(dbRef(db, `users/${activeUser.uid}/credentials`));
    return snapshot.exists() ? snapshot.val() : null;
  };

  const saveAISettings = async (settings) => {
    const activeUser = user.value || await waitForAuth();
    if (!activeUser) return;
    await set(dbRef(db, `users/${activeUser.uid}/aiSettings`), settings);
  };

  const loadAISettings = async () => {
    const activeUser = user.value || await waitForAuth();
    if (!activeUser) return null;
    const snapshot = await get(dbRef(db, `users/${activeUser.uid}/aiSettings`));
    return snapshot.exists() ? snapshot.val() : null;
  };

  return { user, setUser, saveCredentials, loadCredentials, saveAISettings, loadAISettings };
});
