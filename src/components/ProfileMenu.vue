<template>
  <q-btn round flat size="md" :padding="photoURL ? '4px' : 'sm'">
    <q-avatar size="32px">
      <img v-if="photoURL" :src="photoURL" referrerpolicy="no-referrer" />
      <q-icon v-else name="account_circle" size="32px" color="white" />
    </q-avatar>
    <q-menu anchor="bottom right" self="top right">
      <q-list style="min-width: 150px">
        <q-item-label header class="text-grey-8">{{ displayName }}</q-item-label>
        <q-separator />
        <q-item clickable v-close-popup @click="lgDialogOpen = true">
          <q-item-section avatar>
            <q-icon name="link" color="primary" />
          </q-item-section>
          <q-item-section>LG account</q-item-section>
        </q-item>
        <q-item clickable v-close-popup @click="logout">
          <q-item-section avatar>
            <q-icon name="logout" color="negative" />
          </q-item-section>
          <q-item-section class="text-negative">Logout</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-btn>
  <LgAccountDialog v-model="lgDialogOpen" />
</template>

<script setup>
import { computed, ref } from 'vue';
import LgAccountDialog from 'src/components/LgAccountDialog.vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from 'src/stores/authStore';
import { auth } from 'src/boot/firebase';
import { signOut } from 'firebase/auth';

const router = useRouter();
const authStore = useAuthStore();
const lgDialogOpen = ref(false);

const displayName = computed(() => {
  const u = authStore.user;
  return u?.displayName || u?.email || 'Account';
});

const photoURL = computed(() => authStore.user?.photoURL || null);

const logout = () => {
  authStore.setUser(null);
  router.push('/signin');
  signOut(auth).catch(() => {});
};
</script>
