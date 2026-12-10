<script setup>
import { ref, watch } from 'vue'
import { Eye, EyeOff, Globe, KeyRound } from 'lucide-vue-next'
import { auth } from 'src/services/firebase'
import { useAuthStore } from 'src/stores/authStore'
import { lgThinqApi } from 'src/services/lgThinqApi'
import { markCredentialsSaved } from 'src/router/guards'
import { Button, ErrorState, IconButton, Input } from 'src/components/ui'

/**
 * LG ThinQ Personal Access Token + country. The token is checked against LG
 * (by listing devices) before it is saved to the user's credentials.
 * Emits `saved` with the device list. Used by sign-in setup and Settings.
 */
const props = defineProps({
  country: { type: String, default: 'PH' },
  submitLabel: { type: String, default: 'Save' },
  /** Full-width large button (sign-in page). */
  block: Boolean,
})
const emit = defineEmits(['saved'])

const authStore = useAuthStore()
const countryInput = ref(props.country)
const patToken = ref('')
const showPat = ref(false)
const busy = ref(false)
const error = ref('')
watch(
  () => props.country,
  (c) => (countryInput.value = c || countryInput.value),
)

async function submit() {
  error.value = ''
  const credentials = { patToken: patToken.value.trim(), country: countryInput.value.trim().toUpperCase() }
  if (!/^[A-Z]{2}$/.test(credentials.country)) {
    error.value = 'Use a 2-letter country code, like PH or US.'
    return
  }
  busy.value = true
  try {
    const devices = await lgThinqApi.listDevices(credentials)
    await authStore.saveCredentials(credentials.patToken, credentials.country)
    markCredentialsSaved(auth.currentUser.uid)
    patToken.value = ''
    emit('saved', devices)
  } catch (err) {
    error.value = err.kind === 'auth' ? 'LG ThinQ rejected this token. Check the token and the country code.' : err.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="submit">
    <ErrorState v-if="error" inline :retryable="false" title="Couldn't connect" :message="error" />
    <Input
      v-model="countryInput"
      label="Country"
      maxlength="2"
      autocomplete="country"
      class="[&_input]:uppercase"
      hint="2-letter code of your LG account's country, e.g. PH, US, KR."
      required
    >
      <template #leading><Globe /></template>
    </Input>
    <Input v-model="patToken" label="Personal Access Token" :type="showPat ? 'text' : 'password'" autocomplete="off" required>
      <template #leading><KeyRound /></template>
      <template #trailing>
        <IconButton :label="showPat ? 'Hide token' : 'Show token'" size="icon-sm" :tooltip="false" @click="showPat = !showPat">
          <EyeOff v-if="showPat" /><Eye v-else />
        </IconButton>
      </template>
    </Input>
    <div class="rounded-2xl bg-sky-50 p-3.5 text-xs leading-relaxed text-sky-900 ring-1 ring-inset ring-sky-100">
      <p class="font-semibold">Where do I get a token?</p>
      <p class="mt-1">
        Sign in at
        <a
          href="https://connect-pat.lgthinq.com"
          target="_blank"
          rel="noopener noreferrer"
          class="font-medium text-blue-700 underline underline-offset-2"
          >connect-pat.lgthinq.com</a
        >
        with your LG account, create a token with device access, and paste it here.
      </p>
    </div>
    <Button
      type="submit"
      :size="block ? 'lg' : 'md'"
      :class="block && 'w-full'"
      :loading="busy"
      :disabled="busy || !patToken || !countryInput"
    >
      {{ submitLabel }}
    </Button>
    <slot />
  </form>
</template>
