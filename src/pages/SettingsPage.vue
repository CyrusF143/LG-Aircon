<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { TabsContent, TabsIndicator, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import { ArrowRight, KeyRound, Link2, LogOut, Palette, Sparkles } from 'lucide-vue-next'
import { useAccount } from 'src/composables/useAccount'
import { getLgCredentials } from 'src/composables/useLgCredentials'
import { useLgStatus } from 'src/composables/useLgStatus'
import { toast } from 'src/composables/useToast'
import { Button, PageHeader, Panel, Skeleton, StatusPill, ThemeToggle } from 'src/components/ui'
import UserAvatar from 'src/components/layout/UserAvatar.vue'
import PatForm from 'src/components/auth/PatForm.vue'
import AiSettingsPanel from 'src/components/settings/AiSettingsPanel.vue'
import KnowledgeBasePanel from 'src/components/settings/KnowledgeBasePanel.vue'

/**
 * Settings in tabs (?tab=general|lg|ai): appearance and account, the LG ThinQ
 * token, and AI Insights (Gemini key, model, weather location, knowledge base).
 */
const route = useRoute()
const router = useRouter()
const TABS = [
  { value: 'general', label: 'General', icon: Palette },
  { value: 'lg', label: 'LG ThinQ', icon: KeyRound },
  { value: 'ai', label: 'AI', icon: Sparkles },
]
const tab = computed({
  get: () => (TABS.some((t) => t.value === route.query.tab) ? route.query.tab : 'general'),
  set: (v) => router.replace({ query: v === 'general' ? {} : { tab: v } }),
})

const { name, email, signOut } = useAccount()
const lg = useLgStatus()
const LG_PILLS = {
  connected: ['live', 'Connected'],
  paused: ['paused', 'Paused'],
  needs_reconnect: ['error', 'Needs reconnect'],
  not_connected: ['off', 'Not connected'],
}
const lgPill = computed(() => LG_PILLS[lg.status.value?.state])

// Current PAT credentials (country + last characters of the token).
const creds = ref(null)
const credsLoading = ref(true)
const credsError = ref(null)
async function loadCreds() {
  credsLoading.value = true
  credsError.value = null
  try {
    creds.value = await getLgCredentials()
  } catch (err) {
    creds.value = null
    credsError.value = err
  } finally {
    credsLoading.value = false
  }
}
onMounted(loadCreds)
const tokenHint = computed(() => (creds.value?.patToken ? `••••${creds.value.patToken.slice(-4)}` : ''))

function onPatSaved(devices) {
  toast.success('Token updated', `Found ${devices.length} device${devices.length === 1 ? '' : 's'}.`)
  loadCreds()
}
</script>

<template>
  <div class="mx-auto w-full max-w-3xl">
    <PageHeader title="Settings" />

    <TabsRoot v-model="tab" class="flex flex-col gap-6">
      <TabsList
        aria-label="Settings sections"
        class="relative flex w-full gap-1 rounded-2xl bg-slate-100 p-1 sm:w-fit"
      >
        <TabsIndicator
          class="absolute bottom-1 left-0 top-1 w-(--reka-tabs-indicator-size) translate-x-(--reka-tabs-indicator-position) rounded-xl bg-surface shadow-sm transition-[width,translate] duration-300"
        />
        <TabsTrigger
          v-for="t in TABS"
          :key="t.value"
          :value="t.value"
          class="focus-ring relative z-10 inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-slate-600 transition hover:text-ink data-[state=active]:text-ink sm:flex-none [&_svg]:size-4"
        >
          <component :is="t.icon" aria-hidden="true" />{{ t.label }}
        </TabsTrigger>
      </TabsList>

      <!-- General -->
      <TabsContent value="general" class="space-y-6 outline-none">
        <Panel title="Appearance" description="Light, dark, or follow your device.">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <span class="text-sm font-medium text-slate-700">Theme</span>
            <ThemeToggle :icon-only="false" size="md" />
          </div>
        </Panel>

        <Panel title="Account">
          <div class="flex flex-wrap items-center gap-4">
            <UserAvatar class="size-12 text-sm" />
            <div class="min-w-0 flex-1">
              <p class="truncate font-semibold text-ink">{{ name }}</p>
              <p class="truncate text-sm text-slate-500">{{ email }}</p>
            </div>
            <Button variant="outline" class="text-red-600 hover:bg-red-50 hover:text-red-700" @click="signOut">
              <LogOut />Sign out
            </Button>
          </div>
        </Panel>
      </TabsContent>

      <!-- LG ThinQ -->
      <TabsContent value="lg" class="space-y-6 outline-none">
        <Panel title="Personal Access Token" description="Lets the app read your devices, live status and daily energy from LG ThinQ.">
          <div class="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm ring-1 ring-inset ring-slate-100">
            <template v-if="credsLoading"><Skeleton class="h-4 w-48" /></template>
            <template v-else-if="creds">
              <span><span class="text-slate-500">Country</span> <b class="ml-1 text-ink">{{ creds.country }}</b></span>
              <span><span class="text-slate-500">Token</span> <b class="ml-1 font-mono text-ink">{{ tokenHint }}</b></span>
            </template>
            <span v-else-if="credsError" class="flex flex-wrap items-center gap-x-3 text-slate-500">
              Couldn't load your current token.
              <Button variant="link" size="sm" @click="loadCreds">Try again</Button>
            </span>
            <span v-else class="text-slate-500">No token saved.</span>
          </div>
          <h3 class="mb-3 text-sm font-semibold text-ink">Replace token</h3>
          <PatForm :country="creds?.country || 'PH'" submit-label="Check and save" @saved="onPatSaved" />
        </Panel>

        <Panel title="LG account (hourly data)" description="A separate sign-in, kept on our server, that unlocks hour-by-hour energy.">
          <template v-if="lgPill" #actions><StatusPill :status="lgPill[0]" :label="lgPill[1]" /></template>
          <Button variant="outline" :as="RouterLink" to="/device"><Link2 />Manage on the Device page<ArrowRight /></Button>
        </Panel>
      </TabsContent>

      <!-- AI -->
      <TabsContent value="ai" class="space-y-6 outline-none">
        <AiSettingsPanel />
        <KnowledgeBasePanel />
        <div class="flex justify-end">
          <Button variant="outline" :as="RouterLink" to="/insights"><Sparkles />Open AI Insights<ArrowRight /></Button>
        </div>
      </TabsContent>
    </TabsRoot>

  </div>
</template>
