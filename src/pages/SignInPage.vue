<template>
  <q-page class="signin">
    <!-- Brand panel (desktop) -->
    <section class="brand" aria-label="About AirCon Monitor">
      <AirflowScene class="brand-scene" />
      <div class="brand-fade brand-fade--side" aria-hidden="true" />
      <div class="brand-fade brand-fade--bottom" aria-hidden="true" />

      <AppLogo light size="lg" class="brand-logo" />

      <div class="brand-copy">
        <h2 class="brand-title">
          Your aircon's energy,<br />
          <span class="brand-accent">clear</span> at a glance<span class="brand-dot">.</span>
        </h2>
        <p class="brand-text">
          Live status, hourly usage and your share of the electricity bill, from your LG ThinQ account.
        </p>
        <ul class="brand-features">
          <li v-for="f in features" :key="f.title" class="brand-feature">
            <span class="brand-feature-icon" :style="{ color: f.color }"><q-icon :name="f.icon" size="22px" /></span>
            <span>
              <span class="brand-feature-title">{{ f.title }}</span>
              <span class="brand-feature-text">{{ f.text }}</span>
            </span>
          </li>
        </ul>
      </div>

      <p class="brand-foot">Not affiliated with LG Electronics.</p>
    </section>

    <!-- Form panel -->
    <section class="form-side">
      <div class="form-top">
        <AppLogo class="form-logo" />
        <ThemeToggle />
      </div>

      <div class="form-body">
        <template v-if="step === 'checking'">
          <q-skeleton type="text" width="190px" height="40px" />
          <q-skeleton type="text" width="260px" />
          <q-skeleton type="rect" height="48px" class="q-mt-lg rounded-borders" />
          <q-skeleton type="rect" height="48px" class="q-mt-sm rounded-borders" />
        </template>

        <template v-else>
          <!-- Progress: 1 Sign in · 2 Connect LG -->
          <ol class="steps" aria-label="Steps">
            <li class="step" :class="step === 'auth' ? 'step--active' : 'step--done'">
              <span class="step-num">{{ step === 'auth' ? 1 : '✓' }}</span>Sign in
            </li>
            <li class="step-line" aria-hidden="true" />
            <li class="step" :class="{ 'step--active': step === 'setup' }" :aria-current="step === 'setup' ? 'step' : undefined">
              <span class="step-num">2</span>Connect LG
            </li>
          </ol>

          <h1 class="form-title">{{ title }}</h1>
          <p class="form-sub">{{ subtitle }}</p>

          <div v-if="error" class="form-error" role="alert">
            <q-icon name="error" size="18px" />
            <div><b>Couldn't continue.</b> {{ error }}</div>
          </div>

          <!-- Step 1: sign in -->
          <div v-if="step === 'auth'" class="form-block">
            <template v-if="mode !== 'reset'">
              <q-btn
                outline
                no-caps
                size="lg"
                class="full-width google-btn"
                :loading="busy === 'google'"
                :disable="!!busy"
                @click="withGoogle"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" class="google-mark">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
                </svg>
                Continue with Google
              </q-btn>
              <div class="divider"><span />or with email<span /></div>
            </template>

            <q-form class="email-form" @submit.prevent="withEmail">
              <q-input
                v-model="email"
                outlined
                type="email"
                label="Email"
                autocomplete="email"
                placeholder="you@example.com"
              >
                <template #prepend><q-icon name="mail" /></template>
              </q-input>
              <div v-if="mode !== 'reset'">
                <q-input
                  v-model="password"
                  outlined
                  label="Password"
                  :type="showPassword ? 'text' : 'password'"
                  :autocomplete="mode === 'signup' ? 'new-password' : 'current-password'"
                  :hint="mode === 'signup' ? 'At least 6 characters.' : undefined"
                >
                  <template #prepend><q-icon name="lock" /></template>
                  <template #append>
                    <q-btn
                      flat
                      round
                      dense
                      :icon="showPassword ? 'visibility_off' : 'visibility'"
                      :aria-label="showPassword ? 'Hide password' : 'Show password'"
                      @click="showPassword = !showPassword"
                    />
                  </template>
                </q-input>
                <button v-if="mode === 'signin'" type="button" class="link-btn forgot" @click="setMode('reset')">
                  Forgot password?
                </button>
              </div>
              <q-btn
                type="submit"
                unelevated
                no-caps
                size="lg"
                color="primary"
                class="full-width"
                :label="{ signin: 'Sign in', signup: 'Create account', reset: 'Send reset link' }[mode]"
                :loading="busy === 'email' || busy === 'reset'"
                :disable="!!busy || !email || (mode !== 'reset' && !password)"
              />
            </q-form>

            <p class="switch">
              <template v-if="mode === 'signin'">
                New here?
                <button type="button" class="link-btn" @click="setMode('signup')">Create an account</button>
              </template>
              <template v-else>
                {{ mode === 'signup' ? 'Already have an account?' : 'Remembered it?' }}
                <button type="button" class="link-btn" @click="setMode('signin')">Sign in</button>
              </template>
            </p>
          </div>

          <!-- Step 2: connect LG ThinQ -->
          <PatForm v-else :country="country" submit-label="Connect and continue" block class="form-block" @saved="onSetupSaved">
            <p class="switch">
              Signed in as {{ auth.currentUser?.email }} ·
              <button type="button" class="link-btn" @click="useOtherAccount">Use another account</button>
            </p>
          </PatForm>
        </template>
      </div>

      <p class="form-foot">Not affiliated with LG Electronics.</p>
    </section>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { auth } from 'src/boot/firebase'
import { useAuthStore } from 'src/stores/authStore'
import { clearCredentialsCache } from 'src/router/guards'
import AppLogo from 'src/components/AppLogo.vue'
import ThemeToggle from 'src/components/ThemeToggle.vue'
import AirflowScene from 'src/components/auth/AirflowScene.vue'
import PatForm from 'src/components/auth/PatForm.vue'

// Sign in (Google or email/password, via the Firebase SDK) and, the first time,
// connect LG ThinQ with a Personal Access Token. `?step=setup` reopens the PAT
// step for a signed-in user (e.g. to replace an expired token).
const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const step = ref('checking') // checking | auth | setup
const mode = ref('signin') // signin | signup | reset
const busy = ref('') // google | email | reset | ''
const error = ref('')

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const country = ref('PH')

const features = [
  { icon: 'speed', color: '#7dd3fc', title: 'Live status', text: 'Temperature, mode and power at a glance' },
  { icon: 'bar_chart', color: '#67e8f9', title: 'Hourly energy', text: 'See exactly when your aircon uses power' },
  { icon: 'receipt_long', color: '#6ee7b7', title: 'Bill share', text: "Your aircon's part of the electricity bill" },
  { icon: 'auto_awesome', color: '#c7d2fe', title: 'AI insights', text: 'Ask questions about your usage' },
]

// Only same-app paths, never "//host" or full URLs.
const redirectTo = computed(() => {
  const r = route.query.redirect
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/'
})

const AUTH_ERRORS = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/invalid-login-credentials': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'No account with that email. Create one instead?',
  'auth/invalid-email': "That email address doesn't look right.",
  'auth/email-already-in-use': 'An account with this email already exists. Sign in instead.',
  'auth/weak-password': 'Use at least 6 characters for the password.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/network-request-failed': "Couldn't connect. Check your internet connection.",
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
  'auth/account-exists-with-different-credential': 'This email is already used with another sign-in method.',
}
const authMessage = (err) => AUTH_ERRORS[err?.code] || err?.message || 'Something went wrong. Try again.'

async function afterSignIn(user, { welcome = true } = {}) {
  authStore.setUser(user)
  let credentials = null
  try {
    credentials = await authStore.loadCredentials()
  } catch {
    // Database unreachable: fall through to setup, which re-validates anyway.
  }
  if (credentials?.country) country.value = credentials.country
  if (credentials?.patToken && route.query.step !== 'setup') {
    if (welcome) $q.notify({ type: 'positive', message: `Welcome back, ${user.displayName || user.email}`, icon: 'check_circle' })
    router.replace(redirectTo.value)
    return
  }
  error.value = ''
  step.value = 'setup'
}

onMounted(async () => {
  await auth.authStateReady()
  if (auth.currentUser) await afterSignIn(auth.currentUser, { welcome: false })
  else step.value = 'auth'
})

async function withGoogle() {
  busy.value = 'google'
  error.value = ''
  try {
    const { user } = await signInWithPopup(auth, new GoogleAuthProvider())
    await afterSignIn(user)
  } catch (err) {
    // Closing the Google window isn't an error worth showing.
    if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(err?.code)) error.value = authMessage(err)
  } finally {
    busy.value = ''
  }
}

async function withEmail() {
  error.value = ''
  if (mode.value === 'reset') return resetPassword()
  busy.value = 'email'
  try {
    const fn = mode.value === 'signup' ? createUserWithEmailAndPassword : signInWithEmailAndPassword
    const { user } = await fn(auth, email.value.trim(), password.value)
    await afterSignIn(user)
  } catch (err) {
    error.value = authMessage(err)
  } finally {
    busy.value = ''
  }
}

async function resetPassword() {
  busy.value = 'reset'
  try {
    await sendPasswordResetEmail(auth, email.value.trim())
    $q.notify({ type: 'positive', message: 'Check your inbox', caption: `We sent a password reset link to ${email.value.trim()}.` })
    mode.value = 'signin'
  } catch (err) {
    error.value = authMessage(err)
  } finally {
    busy.value = ''
  }
}

function setMode(m) {
  mode.value = m
  error.value = ''
}

// PatForm checked the token against LG and saved it.
function onSetupSaved(devices) {
  $q.notify({
    type: 'positive',
    message: 'LG ThinQ connected',
    caption: `Found ${devices.length} device${devices.length === 1 ? '' : 's'}.`,
    icon: 'check_circle',
  })
  router.replace(redirectTo.value === '/' ? '/devices' : redirectTo.value)
}

async function useOtherAccount() {
  await signOut(auth).catch(() => {})
  authStore.setUser(null)
  clearCredentialsCache()
  error.value = ''
  step.value = 'auth'
}

const title = computed(() =>
  step.value === 'setup'
    ? 'Connect LG ThinQ'
    : { signin: 'Welcome back', signup: 'Create your account', reset: 'Reset your password' }[mode.value],
)
const subtitle = computed(() =>
  step.value === 'setup'
    ? 'Paste a Personal Access Token so we can read your devices. You only do this once.'
    : {
        signin: 'Sign in to see your aircon and its energy use.',
        signup: 'Use your email, or continue with Google.',
        reset: "Enter your email and we'll send you a reset link.",
      }[mode.value],
)
</script>

<style scoped>
.signin {
  display: grid;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--app-page);
}
@media (min-width: 1024px) {
  .signin {
    grid-template-columns: 1.1fr 1fr;
  }
}

/* ---- Brand panel ---- */
.brand {
  display: none;
  position: relative;
  overflow: hidden;
  container-type: inline-size;
  flex-direction: column;
  justify-content: space-between;
  padding: 48px 56px;
  background: #051334;
  color: #fff;
}
@media (min-width: 1024px) {
  .brand {
    display: flex;
  }
}
.brand-scene {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.brand-fade {
  position: absolute;
  pointer-events: none;
}
.brand-fade--side {
  inset: 0;
  background: linear-gradient(to right, rgba(5, 19, 52, 0.9), rgba(5, 19, 52, 0.4), transparent);
}
.brand-fade--bottom {
  inset: auto 0 0 0;
  height: 66%;
  background: linear-gradient(to top, #051334, rgba(5, 19, 52, 0.7), transparent);
}
.brand-logo,
.brand-copy,
.brand-foot {
  position: relative;
}
.brand-copy {
  max-width: 520px;
}
.brand-title {
  margin: 0;
  font-size: 40px;
  line-height: 1.08;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #fff;
}
@media (min-width: 1440px) {
  .brand-title {
    font-size: 48px;
  }
}
.brand-accent {
  color: #7dd3fc;
}
.brand-dot {
  color: #22d3ee;
}
.brand-text {
  margin: 20px 0 0;
  max-width: 440px;
  font-size: 16px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.75);
}
.brand-features {
  list-style: none;
  margin: 36px 0 0;
  padding: 0;
  display: grid;
  gap: 12px;
  max-width: 384px;
}
.brand-feature {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.07);
  box-shadow: 0 10px 24px -8px rgba(0, 0, 0, 0.25);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  line-height: 1.3;
}
.brand-feature-icon {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.1);
}
.brand-feature-title {
  display: block;
  font-size: 14px;
  font-weight: 650;
  color: #fff;
}
.brand-feature-text {
  display: block;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.7);
}
.brand-foot {
  margin: 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.5);
}

/* ---- Form panel ---- */
.form-side {
  display: flex;
  flex-direction: column;
  padding: 24px 20px;
}
@media (min-width: 600px) {
  .form-side {
    padding: 24px 40px;
  }
}
.form-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
@media (min-width: 1024px) {
  .form-logo {
    visibility: hidden;
  }
}
.form-body {
  flex: 1;
  width: 100%;
  max-width: 384px;
  margin: 0 auto;
  padding: 40px 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.steps {
  list-style: none;
  margin: 0 0 24px;
  padding: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--app-faint);
}
.step {
  display: flex;
  align-items: center;
  gap: 6px;
}
.step-num {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  background: var(--app-surface-3);
  color: var(--app-muted);
}
.step--active {
  color: var(--app-primary-ink);
}
.step--active .step-num {
  background: var(--app-primary-solid);
  color: #fff;
}
.step--done {
  color: var(--tone-positive);
}
.step--done .step-num {
  background: #16a34a;
  color: #fff;
}
.step-line {
  width: 24px;
  height: 1px;
  background: var(--app-border-strong);
}
.form-title {
  margin: 0;
  font-size: 26px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--app-ink);
}
@media (min-width: 600px) {
  .form-title {
    font-size: 30px;
  }
}
.form-sub {
  margin: 8px 0 0;
  font-size: 14px;
  color: var(--app-muted);
}
.form-error {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin-top: 24px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  background: var(--tone-negative-bg);
  color: var(--app-ink);
  font-size: 13px;
  line-height: 1.45;
}
.form-error .q-icon {
  color: var(--tone-negative);
  margin-top: 1px;
}
.form-block {
  margin-top: 24px;
}
.google-btn {
  color: var(--app-ink);
  font-size: 15px;
  font-weight: 600;
}
.google-btn:before {
  border-color: var(--app-border-strong) !important;
}
.google-mark {
  width: 20px;
  height: 20px;
  margin-right: 10px;
}
.divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 24px 0;
  font-size: 12px;
  color: var(--app-faint);
}
.divider span {
  flex: 1;
  height: 1px;
  background: var(--app-border-strong);
}
.email-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.link-btn {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 600;
  color: var(--app-primary-ink);
  cursor: pointer;
  border-radius: 4px;
}
.link-btn:hover {
  text-decoration: underline;
}
.forgot {
  margin-top: 8px;
  font-size: 12.5px;
}
.switch {
  margin: 24px 0 0;
  text-align: center;
  font-size: 14px;
  color: var(--app-muted);
}
.form-foot {
  margin: 0;
  text-align: center;
  font-size: 12px;
  color: var(--app-faint);
}
@media (min-width: 1024px) {
  .form-foot {
    display: none;
  }
}
</style>
