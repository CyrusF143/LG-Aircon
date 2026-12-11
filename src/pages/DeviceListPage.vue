<template>
  <q-page class="app-container">
    <div class="dl-wrap page-stack fade-up">
      <PageHeader title="Choose your aircon" subtitle="Devices on your LG ThinQ account.">
        <template #actions>
          <q-btn outline round color="primary" icon="refresh" aria-label="Reload devices" :loading="loading" @click="load">
            <q-tooltip>Reload devices</q-tooltip>
          </q-btn>
        </template>
      </PageHeader>

      <!-- Loading -->
      <div v-if="loading && !devices.length" class="dl-grid" aria-busy="true" aria-label="Loading devices">
        <div v-for="i in 2" :key="i" class="app-panel dl-card">
          <q-skeleton type="rect" width="56px" height="56px" class="dl-skel-icon" />
          <div class="dl-card-body">
            <q-skeleton type="text" width="60%" />
            <q-skeleton type="text" width="40%" />
          </div>
        </div>
      </div>

      <!-- Error -->
      <AppPanel v-else-if="error" padding="none">
        <EmptyState
          icon="error"
          tone="negative"
          :title="error.kind === 'auth' ? 'LG ThinQ rejected your token' : `Couldn't load your devices`"
          :text="error.kind === 'auth' ? 'It may have expired or been deleted. Add a new Personal Access Token to continue.' : error.message"
        >
          <q-btn v-if="error.kind === 'auth'" unelevated no-caps color="primary" icon="key" label="Update token" to="/login?step=setup" />
          <q-btn v-else flat no-caps color="primary" icon="refresh" label="Try again" :loading="loading" @click="load" />
        </EmptyState>
      </AppPanel>

      <!-- Empty -->
      <AppPanel v-else-if="!devices.length" padding="none">
        <EmptyState
          icon="mode_fan_off"
          title="No devices on this LG account"
          text="Add your aircon in the LG ThinQ app first, then reload. Check that the token belongs to the same LG account."
        >
          <q-btn outline no-caps color="primary" icon="refresh" label="Reload" :loading="loading" @click="load" />
        </EmptyState>
      </AppPanel>

      <!-- Devices -->
      <ul v-else class="dl-grid">
        <li v-for="d in sorted" :key="d.deviceId">
          <button
            type="button"
            class="app-panel dl-card"
            :class="{ 'dl-card--current': d.deviceId === currentId }"
            :aria-current="d.deviceId === currentId ? 'true' : undefined"
            @click="choose(d)"
          >
            <span class="dl-icon" :class="{ 'dl-icon--ac': isAc(d) }" aria-hidden="true">
              <q-icon :name="isAc(d) ? 'ac_unit' : 'radio_button_checked'" size="28px" />
            </span>
            <span class="dl-card-body">
              <span class="dl-name-row">
                <span class="dl-name">{{ d.deviceInfo.alias || 'Unnamed device' }}</span>
                <StatusPill v-if="d.deviceId === currentId" label="Current" tone="energy" icon="check" />
              </span>
              <span class="dl-type">{{ fmtDeviceType(d.deviceInfo.deviceType) }}</span>
              <span class="dl-meta">
                <StatusPill
                  :label="d.deviceInfo.reportable ? 'Active' : 'Inactive'"
                  :tone="d.deviceInfo.reportable ? 'positive' : 'neutral'"
                />
                <span class="dl-model">{{ d.deviceInfo.modelName }}</span>
              </span>
            </span>
            <q-icon name="chevron_right" size="22px" class="dl-arrow" />
          </button>
        </li>
      </ul>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from 'src/stores/authStore'
import { useDeviceStore } from 'src/stores/deviceStore'
import { lgThinqApi } from 'src/services/lgThinqApi'
import { fmtDeviceType } from 'src/lib/format'
import PageHeader from 'src/components/ui/PageHeader.vue'
import AppPanel from 'src/components/ui/AppPanel.vue'
import StatusPill from 'src/components/ui/StatusPill.vue'
import EmptyState from 'src/components/ui/EmptyState.vue'

// Pick the device to monitor. Shown inside the shell but without section
// navigation (nothing to navigate to until a device is chosen).
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const deviceStore = useDeviceStore()

const devices = ref([])
const loading = ref(true)
const error = ref(null) // { message, kind }

const currentId = computed(() => deviceStore.selectedDevice?.deviceId)
const isAc = (d) => /AIR_CONDITIONER/.test(d.deviceInfo?.deviceType || '')
// Air conditioners first; the app is built for them.
const sorted = computed(() => [...devices.value].sort((a, b) => Number(isAc(b)) - Number(isAc(a))))

async function load() {
  loading.value = true
  error.value = null
  try {
    const credentials = await authStore.loadCredentials()
    if (!credentials?.patToken) {
      router.replace('/login?step=setup')
      return
    }
    devices.value = await lgThinqApi.listDevices(credentials)
  } catch (err) {
    error.value = { message: err.message, kind: err.kind }
  } finally {
    loading.value = false
  }
}
onMounted(load)

function choose(d) {
  deviceStore.setDevice({
    deviceId: d.deviceId,
    name: d.deviceInfo.alias || 'Unnamed device',
    type: fmtDeviceType(d.deviceInfo.deviceType),
    model: d.deviceInfo.modelName || '',
  })
  const r = route.query.redirect
  router.push(typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/')
}
</script>

<style scoped>
.dl-wrap {
  max-width: 896px;
  margin: 0 auto;
}
.dl-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
}
/* Let cards shrink below their content (long names, the Current chip). */
.dl-grid > li {
  min-width: 0;
}
.dl-card {
  width: 100%;
  color: inherit;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: transform 0.2s var(--ease-out), box-shadow 0.2s var(--ease-out), border-color 0.2s;
}
.dl-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--panel-shadow-hover);
  border-color: var(--app-border-strong);
}
.dl-card:hover .dl-arrow {
  color: var(--app-primary);
  transform: translateX(2px);
}
.dl-card--current {
  box-shadow: 0 0 0 2px #38bdf8, var(--panel-shadow);
}
.dl-icon {
  width: 56px;
  height: 56px;
  border-radius: 18px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--app-surface-3);
  color: var(--app-muted);
}
.dl-icon--ac {
  color: #fff;
  background: linear-gradient(135deg, #38bdf8, #2563eb);
  box-shadow: 0 8px 18px -6px rgba(37, 99, 235, 0.5);
}
.dl-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dl-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  min-width: 0;
}
.dl-skel-icon {
  border-radius: 14px;
  flex-shrink: 0;
}
.dl-card-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
.dl-name {
  font-size: 15.5px;
  font-weight: 650;
  color: var(--app-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dl-type {
  font-size: 13px;
  color: var(--app-muted);
  margin-top: 2px;
}
.dl-model {
  font-size: 11.5px;
  color: var(--app-faint);
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dl-arrow {
  color: var(--app-faint);
  transition: transform 0.2s var(--ease-out), color 0.2s;
}
@media (max-width: 599px) {
  .dl-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .dl-card {
    gap: 12px;
    padding: 14px;
  }
  .dl-icon {
    width: 48px;
    height: 48px;
    border-radius: 15px;
  }
  .dl-name-row {
    flex-wrap: wrap;
    row-gap: 4px;
  }
}
</style>
