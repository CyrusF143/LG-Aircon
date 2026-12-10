<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import {
  BarChart3,
  Eye,
  EyeOff,
  Gauge,
  Lock,
  Mail,
  ReceiptText,
  Sparkles,
} from 'lucide-vue-next'
import { auth } from 'src/services/firebase'
import { useAuthStore } from 'src/stores/authStore'
import { toast } from 'src/composables/useToast'
import {
  Button,
  ErrorState,
  IconButton,
  Input,
  Logo,
  Skeleton,
  ThemeToggle,
} from 'src/components/ui'
import AirflowScene from 'src/components/auth/AirflowScene.vue'
import PatForm from 'src/components/auth/PatForm.vue'

// Sign in (Google or email/password, via the Firebase SDK) and, the first time,
// connect LG ThinQ with a Personal Access Token. `?step=setup` reopens the PAT
// step for a signed-in user (e.g. to replace an expired token).

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const step = ref('checking') // checking | auth | setup
const mode = ref('signin') // signin | signup | reset
const busy = ref('') // google | email | reset | setup | ''
const error = ref('')

const email = ref('')
const password = ref('')
const showPassword = ref(false)

const country = ref('PH')

const features = [
  {
    icon: Gauge,
    color: 'text-[#7dd3fc]',
    title: 'Live status',
    text: 'Temperature, mode and power at a glance',
  },
  {
    icon: BarChart3,
    color: 'text-[#67e8f9]',
    title: 'Hourly energy',
    text: 'See exactly when your aircon uses power',
  },
  {
    icon: ReceiptText,
    color: 'text-[#6ee7b7]',
    title: 'Bill share',
    text: "Your aircon's part of the electricity bill",
  },
  {
    icon: Sparkles,
    color: 'text-indigo-200',
    title: 'AI insights',
    text: 'Ask questions about your usage',
  },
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
  'auth/account-exists-with-different-credential':
    'This email is already used with another sign-in method.',
}
const authMessage = (err) =>
  AUTH_ERRORS[err?.code] || err?.message || 'Something went wrong. Try again.'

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
    if (welcome) toast.success(`Welcome back, ${user.displayName || user.email}`)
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
    if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(err?.code))
      error.value = authMessage(err)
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
    toast.success('Check your inbox', `We sent a password reset link to ${email.value.trim()}.`)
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
  toast.success('LG ThinQ connected', `Found ${devices.length} device${devices.length === 1 ? '' : 's'}.`)
  router.replace(redirectTo.value === '/' ? '/devices' : redirectTo.value)
}

async function useOtherAccount() {
  await signOut(auth).catch(() => {})
  authStore.setUser(null)
  error.value = ''
  step.value = 'auth'
}

const title = computed(() =>
  step.value === 'setup'
    ? 'Connect LG ThinQ'
    : { signin: 'Welcome back', signup: 'Create your account', reset: 'Reset your password' }[
        mode.value
      ],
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

<template>
  <main class="grid min-h-dvh bg-page lg:grid-cols-[1.1fr_1fr]">
    <!-- Brand panel (desktop) -->
    <section
      class="@container relative flex flex-col justify-between overflow-hidden bg-[#051334] px-14 py-12 max-lg:hidden"
    >
      <AirflowScene class="absolute inset-0 size-full" />
      <div
        aria-hidden="true"
        class="absolute inset-0 bg-gradient-to-r from-[#051334]/90 via-[#051334]/40 to-transparent"
      />
      <div
        aria-hidden="true"
        class="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#051334] via-[#051334]/70 to-transparent"
      />

      <Logo tone="light" size="lg" class="relative" />

      <div class="relative max-w-lg">
        <h2 class="text-4xl font-extrabold leading-[1.08] tracking-tight text-white xl:text-5xl">
          Your aircon's energy,<br />
          <span class="text-[#7dd3fc]">clear</span> at a glance<span class="text-[#22d3ee]">.</span>
        </h2>
        <p class="mt-5 max-w-md text-base leading-relaxed text-white/75">
          Live status, hourly usage and your share of the electricity bill, from your LG ThinQ
          account.
        </p>
        <ul class="mt-9 grid max-w-sm gap-3">
          <li
            v-for="f in features"
            :key="f.title"
            class="flex items-center gap-4 rounded-xl border border-white/10 bg-white/[0.07] p-3 shadow-lg shadow-black/10 backdrop-blur-md"
          >
            <span
              :class="[
                'flex size-11 shrink-0 items-center justify-center rounded-lg bg-white/10',
                f.color,
              ]"
            >
              <component :is="f.icon" class="size-5" aria-hidden="true" />
            </span>
            <span class="leading-tight">
              <span class="block text-sm font-semibold text-white">{{ f.title }}</span>
              <span class="block text-xs text-white/70">{{ f.text }}</span>
            </span>
          </li>
        </ul>
      </div>

      <p class="relative text-xs text-white/50">Not affiliated with LG Electronics.</p>
    </section>

    <!-- Form panel -->
    <section class="relative flex flex-col px-5 py-6 sm:px-10">
      <div class="flex items-center justify-between">
        <Logo class="lg:invisible" />
        <ThemeToggle />
      </div>

      <div class="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        <template v-if="step === 'checking'">
          <Skeleton class="h-8 w-48" />
          <Skeleton class="mt-3 h-4 w-64" />
          <Skeleton class="mt-8 h-11 w-full rounded-xl" />
          <Skeleton class="mt-3 h-11 w-full rounded-xl" />
        </template>

        <template v-else>
          <!-- Progress: 1 Sign in · 2 Connect LG -->
          <ol class="mb-6 flex items-center gap-2 text-xs font-medium" aria-label="Steps">
            <li
              :class="[
                'flex items-center gap-1.5',
                step === 'auth' ? 'text-blue-600' : 'text-emerald-600',
              ]"
            >
              <span
                :class="[
                  'flex size-5 items-center justify-center rounded-full text-[11px] text-white',
                  step === 'auth' ? 'bg-blue-600' : 'bg-emerald-600',
                ]"
                >{{ step === 'auth' ? 1 : '✓' }}</span
              >Sign in
            </li>
            <li aria-hidden="true" class="h-px w-6 bg-slate-300" />
            <li
              :class="[
                'flex items-center gap-1.5',
                step === 'setup' ? 'text-blue-600' : 'text-slate-400',
              ]"
              :aria-current="step === 'setup' ? 'step' : undefined"
            >
              <span
                :class="[
                  'flex size-5 items-center justify-center rounded-full text-[11px]',
                  step === 'setup' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500',
                ]"
                >2</span
              >Connect LG
            </li>
          </ol>

          <h1 class="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{{ title }}</h1>
          <p class="mt-2 text-sm text-slate-500">{{ subtitle }}</p>

          <ErrorState
            v-if="error"
            inline
            :retryable="false"
            title="Couldn't continue"
            :message="error"
            class="mt-6"
          />

          <!-- Step 1: sign in -->
          <div v-if="step === 'auth'" class="mt-6">
            <template v-if="mode !== 'reset'">
              <Button
                variant="outline"
                size="lg"
                class="w-full"
                :loading="busy === 'google'"
                :disabled="!!busy"
                @click="withGoogle"
              >
                <svg v-if="busy !== 'google'" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
                  />
                </svg>
                Continue with Google
              </Button>
              <div class="my-6 flex items-center gap-3 text-xs text-slate-400">
                <span class="h-px flex-1 bg-slate-200" />or with email<span
                  class="h-px flex-1 bg-slate-200"
                />
              </div>
            </template>

            <form class="space-y-4" novalidate @submit.prevent="withEmail">
              <Input
                v-model="email"
                label="Email"
                type="email"
                autocomplete="email"
                placeholder="you@example.com"
                required
              >
                <template #leading><Mail /></template>
              </Input>
              <div v-if="mode !== 'reset'">
                <Input
                  v-model="password"
                  label="Password"
                  :type="showPassword ? 'text' : 'password'"
                  :autocomplete="mode === 'signup' ? 'new-password' : 'current-password'"
                  :hint="mode === 'signup' ? 'At least 6 characters.' : ''"
                  required
                >
                  <template #leading><Lock /></template>
                  <template #trailing>
                    <IconButton
                      :label="showPassword ? 'Hide password' : 'Show password'"
                      size="icon-sm"
                      :tooltip="false"
                      @click="showPassword = !showPassword"
                    >
                      <EyeOff v-if="showPassword" /><Eye v-else />
                    </IconButton>
                  </template>
                </Input>
                <button
                  v-if="mode === 'signin'"
                  type="button"
                  class="focus-ring mt-2 cursor-pointer rounded text-xs font-medium text-blue-600 hover:underline"
                  @click="setMode('reset')"
                >
                  Forgot password?
                </button>
              </div>
              <Button
                type="submit"
                size="lg"
                class="w-full"
                :loading="busy === 'email' || busy === 'reset'"
                :disabled="!!busy || !email || (mode !== 'reset' && !password)"
              >
                {{
                  { signin: 'Sign in', signup: 'Create account', reset: 'Send reset link' }[mode]
                }}
              </Button>
            </form>

            <p class="mt-6 text-center text-sm text-slate-500">
              <template v-if="mode === 'signin'">
                New here?
                <button
                  type="button"
                  class="focus-ring cursor-pointer rounded font-medium text-blue-600 hover:underline"
                  @click="setMode('signup')"
                >
                  Create an account
                </button>
              </template>
              <template v-else>
                {{ mode === 'signup' ? 'Already have an account?' : 'Remembered it?' }}
                <button
                  type="button"
                  class="focus-ring cursor-pointer rounded font-medium text-blue-600 hover:underline"
                  @click="setMode('signin')"
                >
                  Sign in
                </button>
              </template>
            </p>
          </div>

          <!-- Step 2: connect LG ThinQ -->
          <PatForm v-else :country="country" submit-label="Connect and continue" block class="mt-6" @saved="onSetupSaved">
            <p class="text-center text-sm text-slate-500">
              Signed in as {{ auth.currentUser?.email }} ·
              <button
                type="button"
                class="focus-ring cursor-pointer rounded font-medium text-blue-600 hover:underline"
                @click="useOtherAccount"
              >
                Use another account
              </button>
            </p>
          </PatForm>
        </template>
      </div>

      <p class="text-center text-xs text-slate-400 lg:hidden">
        Not affiliated with LG Electronics.
      </p>
    </section>
  </main>
</template>
