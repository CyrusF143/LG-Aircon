<template>
  <q-page class="app-container">
    <div class="settings page-stack fade-up">
      <PageHeader title="Settings" />

      <div class="settings-tabs" role="tablist" aria-label="Settings sections">
        <button
          v-for="t in TABS"
          :key="t.value"
          type="button"
          role="tab"
          class="settings-tab"
          :class="{ 'settings-tab--on': tab === t.value }"
          :aria-selected="tab === t.value ? 'true' : 'false'"
          @click="tab = t.value"
        >
          <q-icon :name="t.icon" size="18px" />{{ t.label }}
        </button>
      </div>

      <!-- General -->
      <template v-if="tab === 'general'">
        <AppPanel title="Appearance" caption="Light, dark, or follow your device." icon="palette" tone="energy">
          <div class="settings-row">
            <span class="settings-label">Theme</span>
            <ThemeToggle with-text />
          </div>
        </AppPanel>

        <AppPanel title="Account" icon="person" tone="neutral">
          <div class="account">
            <UserAvatar size="48px" />
            <div class="account-text">
              <div class="account-name">{{ name }}</div>
              <div class="account-email">{{ email }}</div>
            </div>
            <q-btn outline no-caps color="negative" icon="logout" label="Sign out" @click="signOut" />
          </div>
        </AppPanel>
      </template>

      <!-- LG ThinQ -->
      <template v-else-if="tab === 'lg'">
        <AppPanel
          title="Personal Access Token"
          caption="Lets the app read your devices, live status and daily energy from LG ThinQ."
          icon="key"
          tone="energy"
        >
          <div class="token-box">
            <q-skeleton v-if="credsLoading" type="text" width="200px" />
            <template v-else-if="creds">
              <span><span class="text-muted">Country</span> <b>{{ creds.country }}</b></span>
              <span><span class="text-muted">Token</span> <b class="mono">{{ tokenHint }}</b></span>
            </template>
            <span v-else-if="credsError" class="text-muted">
              Couldn't load your current token.
              <q-btn flat dense no-caps color="primary" label="Try again" @click="loadCreds" />
            </span>
            <span v-else class="text-muted">No token saved.</span>
          </div>
          <h3 class="settings-subtitle">Replace token</h3>
          <PatForm :country="creds?.country || 'PH'" submit-label="Check and save" @saved="onPatSaved" />
        </AppPanel>

        <AppPanel
          title="LG account (hourly data)"
          caption="A separate sign-in, kept on the app server, that unlocks hour-by-hour energy."
          icon="link"
          tone="temp"
        >
          <template v-if="lgPill" #actions>
            <StatusPill :label="lgPill.label" :tone="lgPill.tone" dot />
          </template>
          <div>
            <q-btn outline no-caps color="primary" icon="link" icon-right="arrow_forward" label="Manage on the Device page" to="/device" />
          </div>
        </AppPanel>
      </template>

      <!-- AI -->
      <template v-else>
        <AiSettingsPanel />
        <KnowledgeBasePanel />
        <div class="settings-end">
          <q-btn outline no-caps color="primary" icon="auto_awesome" icon-right="arrow_forward" label="Open AI Insights" to="/insights" />
        </div>
      </template>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useAccount } from 'src/composables/useAccount'
import { getLgCredentials } from 'src/composables/useLgCredentials'
import { useLgStatus } from 'src/composables/useLgStatus'
import PageHeader from 'src/components/ui/PageHeader.vue'
import AppPanel from 'src/components/ui/AppPanel.vue'
import StatusPill from 'src/components/ui/StatusPill.vue'
import ThemeToggle from 'src/components/ThemeToggle.vue'
import UserAvatar from 'src/components/UserAvatar.vue'
import PatForm from 'src/components/auth/PatForm.vue'
import AiSettingsPanel from 'src/components/settings/AiSettingsPanel.vue'
import KnowledgeBasePanel from 'src/components/settings/KnowledgeBasePanel.vue'

/** Settings in tabs (?tab=general|lg|ai): appearance and account, the LG ThinQ
 * token, and AI Insights (Gemini key, model, weather location, knowledge base). */
const $q = useQuasar()
const route = useRoute()
const router = useRouter()

const TABS = [
  { value: 'general', label: 'General', icon: 'palette' },
  { value: 'lg', label: 'LG ThinQ', icon: 'key' },
  { value: 'ai', label: 'AI', icon: 'auto_awesome' },
]
const tab = computed({
  get: () => (TABS.some((t) => t.value === route.query.tab) ? route.query.tab : 'general'),
  set: (v) => router.replace({ query: v === 'general' ? {} : { tab: v } }),
})

const { name, email, signOut } = useAccount()
const lg = useLgStatus()
const LG_PILLS = {
  connected: { tone: 'positive', label: 'Connected' },
  paused: { tone: 'warning', label: 'Paused' },
  needs_reconnect: { tone: 'negative', label: 'Needs reconnect' },
  not_connected: { tone: 'neutral', label: 'Not connected' },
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
    // "No token saved" is not an error worth a retry button.
    if (err.kind !== 'auth') credsError.value = err
  } finally {
    credsLoading.value = false
  }
}
onMounted(loadCreds)
const tokenHint = computed(() => (creds.value?.patToken ? `••••${creds.value.patToken.slice(-4)}` : ''))

function onPatSaved(devices) {
  $q.notify({
    type: 'positive',
    message: 'Token updated',
    caption: `Found ${devices.length} device${devices.length === 1 ? '' : 's'}.`,
    icon: 'check_circle',
  })
  loadCreds()
}
</script>

<style scoped>
.settings {
  max-width: 768px;
  margin: 0 auto;
}
.settings-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 16px;
  background: var(--app-surface-3);
  align-self: flex-start;
}
@media (max-width: 599px) {
  .settings-tabs {
    align-self: stretch;
  }
  .settings-tab {
    flex: 1;
  }
}
.settings-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 36px;
  padding: 0 16px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  font: inherit;
  font-size: 14px;
  font-weight: 550;
  color: var(--app-muted);
  cursor: pointer;
  transition: background 0.15s, color 0.15s, box-shadow 0.15s;
}
.settings-tab:hover {
  color: var(--app-ink);
}
.settings-tab--on {
  background: var(--app-surface);
  color: var(--app-ink);
  box-shadow: 0 1px 3px var(--app-shadow-sm);
}
.settings-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.settings-label {
  font-size: 14px;
  font-weight: 550;
  color: var(--app-ink);
}
.settings-subtitle {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
  color: var(--app-ink);
}
.settings-end {
  display: flex;
  justify-content: flex-end;
}
.account {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}
.account-text {
  flex: 1;
  min-width: 0;
}
.account-name {
  font-weight: 650;
  color: var(--app-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.account-email {
  font-size: 13.5px;
  color: var(--app-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.token-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 24px;
  padding: 12px 16px;
  border-radius: var(--radius-lg);
  background: var(--app-surface-2);
  border: 1px solid var(--app-border);
  font-size: 13.5px;
  color: var(--app-ink);
}
.token-box b {
  margin-left: 4px;
}
.mono {
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
}
</style>
