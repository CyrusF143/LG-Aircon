<template>
  <q-avatar :size="size" class="user-avatar">
    <img v-if="photoURL && !broken" :src="photoURL" referrerpolicy="no-referrer" alt="" @error="broken = true" />
    <span v-else>{{ initials }}</span>
  </q-avatar>
</template>

<script setup>
import { ref } from 'vue'
import { useAccount } from 'src/composables/useAccount'

/** Signed-in user's photo, or their initials. */
defineProps({ size: { type: String, default: '34px' } })
const { photoURL, initials } = useAccount()
const broken = ref(false)
</script>

<style scoped>
.user-avatar {
  flex-shrink: 0;
  font-size: 0.38em;
  font-weight: 700;
  color: #1d4ed8;
  background: linear-gradient(135deg, #e0f2fe, #dbeafe);
  box-shadow: 0 0 0 2px var(--app-surface);
}
</style>
