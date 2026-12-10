<template>
  <q-form class="pat-form" @submit.prevent="submit">
    <div v-if="error" class="pat-error" role="alert">
      <q-icon name="error" size="18px" />
      <div><b>Couldn't connect.</b> {{ error }}</div>
    </div>

    <q-input
      v-model="countryInput"
      outlined
      label="Country"
      maxlength="2"
      autocomplete="country"
      input-class="text-uppercase"
      hint="2-letter code of your LG account's country, e.g. PH, US, KR."
    >
      <template #prepend><q-icon name="public" /></template>
    </q-input>

    <q-input
      v-model="patToken"
      outlined
      label="Personal Access Token"
      :type="showPat ? 'text' : 'password'"
      autocomplete="off"
    >
      <template #prepend><q-icon name="key" /></template>
      <template #append>
        <q-btn
          flat
          round
          dense
          :icon="showPat ? 'visibility_off' : 'visibility'"
          :aria-label="showPat ? 'Hide token' : 'Show token'"
          @click="showPat = !showPat"
        />
      </template>
    </q-input>

    <div class="pat-help">
      <div class="pat-help-title">Where do I get a token?</div>
      Sign in at
      <a href="https://connect-pat.lgthinq.com" target="_blank" rel="noopener noreferrer">connect-pat.lgthinq.com</a>
      with your LG account, create a token with device access, and paste it here.
    </div>

    <q-btn
      type="submit"
      unelevated
      no-caps
      color="primary"
      :size="block ? 'lg' : 'md'"
      :class="{ 'full-width': block }"
      :label="submitLabel"
      :loading="busy"
      :disable="busy || !patToken || !countryInput"
    />
    <slot />
  </q-form>
</template>

<script setup>
import { ref, watch } from 'vue'
import { auth } from 'src/boot/firebase'
import { useAuthStore } from 'src/stores/authStore'
import { lgThinqApi } from 'src/services/lgThinqApi'
import { markCredentialsSaved } from 'src/router/guards'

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

<style scoped>
.pat-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.pat-error {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  background: var(--tone-negative-bg);
  color: var(--app-ink);
  font-size: 13px;
  line-height: 1.45;
}
.pat-error .q-icon {
  color: var(--tone-negative);
  margin-top: 1px;
}
.pat-help {
  padding: 12px 14px;
  border-radius: var(--radius-lg);
  background: var(--tone-energy-bg);
  color: var(--app-ink);
  font-size: 12.5px;
  line-height: 1.5;
}
.pat-help-title {
  font-weight: 650;
  margin-bottom: 2px;
}
.pat-help a {
  color: var(--app-primary-ink);
  font-weight: 600;
  text-underline-offset: 2px;
}
</style>
