<template>
  <q-page class="app-container">
    <div class="page-stack device-stack fade-up">
      <!-- "Change device" is in the top bar. -->
      <PageHeader title="Device" subtitle="The aircon you are monitoring and its LG connection." />

      <div class="device-grid">
        <!-- Device info -->
        <AppPanel title="Device info" icon="ac_unit" tone="brand" padding="sm">
          <dl class="info-list">
            <div v-for="r in info" :key="r.label" class="info-row">
              <dt>{{ r.label }}</dt>
              <dd>
                <span :class="{ 'info-mono': r.mono }">{{ r.value || '—' }}</span>
                <q-btn
                  v-if="r.copy && r.value"
                  flat
                  round
                  dense
                  size="sm"
                  icon="content_copy"
                  aria-label="Copy device ID"
                  class="info-copy"
                  @click="copy(r.value)"
                >
                  <q-tooltip>Copy device ID</q-tooltip>
                </q-btn>
              </dd>
            </div>
          </dl>
        </AppPanel>

        <!-- LG account (hourly data) -->
        <AppPanel title="LG account" caption="Hourly energy, straight from LG" icon="link" tone="energy" padding="sm">
          <template v-if="lgPill" #actions>
            <StatusPill :label="lgPill.label" :tone="lgPill.tone" dot />
          </template>

          <div v-if="lg.loading.value && !lg.status.value" class="column q-gutter-sm">
            <q-skeleton type="text" width="70%" />
            <q-skeleton type="text" width="50%" />
          </div>
          <template v-else>
            <p class="lg-text">{{ lgText }}</p>
            <div v-if="lg.failed.value && !lg.status.value" class="lg-text text-faint">
              The app's server didn't answer. Hourly data may be unavailable right now.
            </div>
          </template>
          <div class="lg-actions">
            <q-btn
              unelevated
              no-caps
              dense
              padding="6px 14px"
              color="primary"
              :icon="connected ? 'tune' : 'link'"
              :label="connected ? 'Manage LG account' : 'Connect LG account'"
              @click="lgOpen = true"
            />
            <q-btn flat no-caps dense padding="6px 10px" color="primary" icon="refresh" label="Check again" :loading="lg.loading.value" @click="lg.refresh()" />
          </div>
        </AppPanel>
      </div>

      <!-- Live readings -->
      <AppPanel title="Live readings" :caption="readingsCaption" icon="sensors" tone="temp" padding="sm">
        <template v-if="status.pill.value" #actions>
          <StatusPill :label="status.pill.value.label" :tone="status.pill.value.tone" dot :pulse="!!status.pill.value.pulse" />
        </template>

        <EmptyState
          v-if="status.error.value && !groups.length"
          compact
          icon="error"
          tone="negative"
          :title="status.error.value.kind === 'auth' ? 'LG ThinQ rejected your token' : `Couldn't get the readings`"
          :text="status.error.value.message"
        >
          <q-btn v-if="status.error.value.kind === 'auth'" unelevated no-caps color="primary" icon="key" label="Update token" to="/settings?tab=lg" />
          <q-btn v-else flat no-caps color="primary" icon="refresh" label="Try again" :loading="status.loading.value" @click="status.refresh" />
        </EmptyState>
        <div v-else-if="!groups.length && status.loading.value" class="readings" aria-busy="true">
          <q-skeleton v-for="i in 6" :key="i" type="rect" height="96px" class="readings-skel" />
        </div>
        <p v-else-if="!groups.length" class="lg-text">LG didn't report any readings.</p>

        <div v-else class="readings">
          <section v-for="g in groups" :key="g.key" class="reading">
            <h3 class="reading-title">{{ g.label }}</h3>
            <dl class="reading-list">
              <div v-for="r in g.rows" :key="r.key" class="reading-row">
                <dt>{{ r.label }}</dt>
                <dd class="tabular">{{ r.value }}</dd>
              </div>
            </dl>
          </section>
        </div>
      </AppPanel>
    </div>

    <LgAccountDialog v-model="lgOpen" @update:model-value="(v) => !v && lg.refresh()" />
  </q-page>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useDeviceStore } from 'src/stores/deviceStore'
import { useDeviceStatus } from 'src/composables/useDeviceStatus'
import { usePageRefresh } from 'src/composables/usePageRefresh'
import { useLgStatus } from 'src/composables/useLgStatus'
import { useNow } from 'src/composables/useNow'
import { stateGroups } from 'src/lib/device'
import { fmtAgo } from 'src/lib/format'
import PageHeader from 'src/components/ui/PageHeader.vue'
import AppPanel from 'src/components/ui/AppPanel.vue'
import StatusPill from 'src/components/ui/StatusPill.vue'
import EmptyState from 'src/components/ui/EmptyState.vue'
import LgAccountDialog from 'src/components/LgAccountDialog.vue'

/** The monitored aircon: its details, every live reading, and the LG account link. */
const $q = useQuasar()
const deviceStore = useDeviceStore()
const device = computed(() => deviceStore.selectedDevice)

const status = useDeviceStatus()
const lg = useLgStatus()
const lgOpen = ref(false)
const { markUpdated } = usePageRefresh(() => Promise.all([status.refresh(), lg.refresh()]))
watch(status.updatedAt, (t) => t && markUpdated())
const now = useNow()

const info = computed(() => [
  { label: 'Name', value: device.value?.name },
  { label: 'Type', value: device.value?.type },
  { label: 'Model', value: device.value?.model },
  { label: 'Device ID', value: device.value?.deviceId, mono: true, copy: true },
])
const groups = computed(() => stateGroups(status.raw.value))
const readingsCaption = computed(() =>
  status.updatedAt.value
    ? `Everything LG reports · updated ${fmtAgo(status.updatedAt.value, now.value)}`
    : 'Everything LG reports right now',
)

const LG_PILLS = {
  connected: { tone: 'positive', label: 'Connected' },
  paused: { tone: 'warning', label: 'Paused' },
  needs_reconnect: { tone: 'negative', label: 'Needs reconnect' },
  not_connected: { tone: 'neutral', label: 'Not connected' },
}
const lgPill = computed(() => LG_PILLS[lg.status.value?.state])
const connected = computed(() => ['connected', 'paused'].includes(lg.status.value?.state))
const lgText = computed(() => {
  const s = lg.status.value
  if (!s) return 'A separate LG sign-in, kept encrypted on the app server, that unlocks hour-by-hour energy.'
  if (!s.isOwner) return 'An LG account is already connected by another user of this app.'
  if (s.state === 'connected') return `Connected as ${s.email}${s.deviceAlias ? ` · ${s.deviceAlias}` : ''}.`
  if (s.state === 'paused') return 'LG blocked a request, so the app is waiting before calling LG again. Saved data is used meanwhile.'
  if (s.state === 'needs_reconnect') return 'LG no longer accepts the saved password. Reconnect to keep hourly data coming.'
  return 'Connect the LG account you use in the ThinQ app to see energy hour by hour.'
})

async function copy(value) {
  try {
    await navigator.clipboard.writeText(value)
    $q.notify({ type: 'positive', message: 'Copied to clipboard', icon: 'check_circle' })
  } catch {
    $q.notify({ type: 'negative', message: "Couldn't copy", icon: 'error' })
  }
}
</script>

<style scoped>
.device-stack {
  gap: 16px;
}
.device-grid {
  display: grid;
  gap: 16px;
}
@media (min-width: 1024px) {
  .device-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.device-grid > * {
  min-width: 0;
}
.info-list {
  margin: 0;
}
.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 34px;
  padding: 2px 0;
  border-bottom: 1px solid var(--app-border);
}
.info-row:last-child {
  border-bottom: 0;
}
.info-row dt {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--app-muted);
}
.info-row dd {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--app-ink);
}
.info-row dd > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.info-mono {
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  font-size: 11.5px;
}
.info-copy {
  color: var(--app-muted);
}
.lg-text {
  margin: 0 0 10px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--app-muted);
}
.lg-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
/* Masonry columns: each card is as tall as its own rows, no gaps under short ones. */
.readings {
  columns: 1;
  column-gap: 10px;
}
@media (min-width: 600px) {
  .readings {
    columns: 2;
  }
}
@media (min-width: 1024px) {
  .readings {
    columns: 3;
  }
}
@media (min-width: 1440px) {
  .readings {
    columns: 4;
  }
}
.readings > * {
  break-inside: avoid;
  margin-bottom: 10px;
}
.readings-skel {
  display: block;
  border-radius: var(--radius-md, 10px);
}
.reading {
  min-width: 0;
  padding: 10px 12px;
  border-radius: var(--radius-md, 10px);
  background: var(--app-surface-2);
  border: 1px solid var(--app-border);
}
.reading-title {
  margin: 0;
  font-size: 11px;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  line-height: 1.4;
  color: var(--app-muted);
}
.reading-list {
  margin: 6px 0 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.reading-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
  line-height: 1.45;
}
.reading-row dt {
  min-width: 0;
  color: var(--app-muted);
}
.reading-row dd {
  margin: 0;
  flex-shrink: 0;
  text-align: right;
  font-weight: 600;
  color: var(--app-ink);
}
</style>
