<script setup>
import { computed, reactive, ref } from 'vue'
import { Eye, EyeOff, Link2, Lock, Mail, RefreshCw, Square, Unlink } from 'lucide-vue-next'
import { lgAccountApi, acEnergyApi } from 'src/services/acEnergyApi'
import { useLgStatus } from 'src/composables/useLgStatus'
import { toast } from 'src/composables/useToast'
import { fmtDateTime } from 'src/lib/format'
import { Button, Dialog, ErrorState, IconButton, Input, Panel, Skeleton, StatusPill } from 'src/components/ui'

/**
 * The LG ThinQ app account our server uses for hourly energy: connect,
 * reconnect, retry after a pause, sync missing days, disconnect.
 * The password goes straight to the server (stored encrypted there) and is
 * cleared from the page after each attempt.
 */
const { status, failed, loading, refresh } = useLgStatus()

const STATES = {
  connected: { pill: 'live', label: 'Connected', text: 'Hourly energy comes straight from your LG account.' },
  paused: { pill: 'paused', label: 'Paused', text: 'LG blocked a request, so the app stopped calling LG for a while. Saved data is used meanwhile.' },
  needs_reconnect: { pill: 'error', label: 'Needs reconnect', text: 'LG no longer accepts the saved password. Enter it again to reconnect.' },
  not_connected: { pill: 'off', label: 'Not connected', text: 'Connect the account you use in the LG ThinQ app to see hourly energy, not just daily totals.' },
}
const s = computed(() => status.value)
const view = computed(() => {
  if (!s.value) return null
  if (!s.value.isOwner) return { pill: 'off', label: 'Managed by another user', text: 'An LG account is already connected by another user of this app.' }
  return STATES[s.value.state] || STATES.not_connected
})
const showForm = computed(() => s.value?.isOwner && (s.value.state === 'not_connected' || s.value.state === 'needs_reconnect'))
const linked = computed(() => s.value?.isOwner && (s.value.state === 'connected' || s.value.state === 'paused'))

// ---- Connect ----
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const busy = ref('') // connect | retry | disconnect
const formEmail = computed({ get: () => email.value || s.value?.email || '', set: (v) => (email.value = v) })

async function connect() {
  busy.value = 'connect'
  try {
    status.value = await lgAccountApi.connect(formEmail.value.trim(), password.value)
    toast.success('LG account connected')
  } catch (err) {
    toast.error(`Couldn't connect`, err.message)
  } finally {
    password.value = '' // never keep it in the page
    busy.value = ''
  }
}

async function retry() {
  busy.value = 'retry'
  try {
    status.value = await lgAccountApi.retry()
    if (status.value.state === 'connected') toast.success('LG is answering again')
    else toast.warning('LG is still not answering', status.value.lastError || '')
  } catch (err) {
    toast.error(`Couldn't retry`, err.message)
  } finally {
    busy.value = ''
  }
}

const confirmDisconnect = ref(false)
async function disconnect() {
  busy.value = 'disconnect'
  try {
    status.value = await lgAccountApi.disconnect()
    sync.message = ''
    confirmDisconnect.value = false
    toast.info('LG account disconnected', 'Saved data is kept.')
  } catch (err) {
    toast.error(`Couldn't disconnect`, err.message)
  } finally {
    busy.value = ''
  }
}

// ---- Sync missing days (one chunk per call until done) ----
const sync = reactive({ running: false, stop: false, progress: 0, message: '' })
async function syncMissing() {
  Object.assign(sync, { running: true, stop: false, progress: 0, message: 'Checking which days are missing…' })
  let saved = 0
  try {
    for (;;) {
      const r = await acEnergyApi.syncMissing()
      if (r.busy) {
        sync.message = 'A sync is already running on the server.'
        break
      }
      saved += r.savedDays
      const done = Math.max(0, r.totalDays - r.remainingDays)
      sync.progress = r.totalDays ? done / r.totalDays : 1
      sync.message = r.done
        ? `Up to date. ${saved} ${saved === 1 ? 'day' : 'days'} saved this time; history starts ${r.historyStarts}.`
        : `${done} of ${r.totalDays} days saved…`
      if (r.done || sync.stop) break
    }
    if (sync.stop) sync.message += ' Stopped. Press Sync again to continue.'
  } catch (err) {
    sync.message = `Stopped: ${err.message}`
    toast.error('Sync stopped', err.message)
    if (err.kind === 'COOLDOWN' || err.kind === 'NEEDS_RECONNECT') await refresh()
  } finally {
    sync.running = false
  }
}
</script>

<template>
  <Panel title="LG account" description="Used for hourly energy data.">
    <template v-if="view" #actions>
      <StatusPill :status="view.pill" :label="view.label" />
    </template>

    <!-- Loading / server unreachable -->
    <div v-if="!view && !failed" class="space-y-3" aria-busy="true">
      <Skeleton class="h-4 w-full" />
      <Skeleton class="h-4 w-2/3" />
    </div>
    <ErrorState
      v-else-if="!view"
      inline
      title="Couldn't reach the server"
      message="It may be waking up; this can take up to a minute."
      :retrying="loading"
      @retry="refresh"
    />

    <template v-else>
      <p class="text-sm text-slate-600">{{ view.text }}</p>
      <p v-if="linked && s.email" class="mt-3 text-sm">
        <span class="font-medium text-ink">{{ s.email }}</span>
        <span v-if="s.deviceAlias" class="text-slate-500"> · {{ s.deviceAlias }}</span>
      </p>

      <!-- Paused -->
      <div
        v-if="s.isOwner && s.state === 'paused'"
        class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-inset ring-amber-100"
      >
        <span>Paused until <b>{{ fmtDateTime(s.cooldownUntil) }}</b></span>
        <Button size="sm" variant="outline" :loading="busy === 'retry'" @click="retry"><RefreshCw />Retry now</Button>
      </div>

      <!-- Connect / reconnect -->
      <form v-if="showForm" class="mt-5 space-y-4" @submit.prevent="connect">
        <Input v-model="formEmail" label="LG account email" type="email" autocomplete="username" required>
          <template #leading><Mail /></template>
        </Input>
        <Input v-model="password" label="LG account password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" required>
          <template #leading><Lock /></template>
          <template #trailing>
            <IconButton :label="showPassword ? 'Hide password' : 'Show password'" size="icon-sm" :tooltip="false" @click="showPassword = !showPassword">
              <EyeOff v-if="showPassword" /><Eye v-else />
            </IconButton>
          </template>
        </Input>
        <p class="text-xs text-slate-500">Stored encrypted on the server and never shown again.</p>
        <Button type="submit" :loading="busy === 'connect'" :disabled="!formEmail || !password">
          <Link2 />{{ s.state === 'needs_reconnect' ? 'Reconnect' : 'Connect' }}
        </Button>
      </form>

      <!-- Sync -->
      <div v-if="linked" class="mt-6 border-t border-slate-100 pt-5">
        <h3 class="text-sm font-semibold text-ink">Sync missing data</h3>
        <p class="mt-1 text-sm text-slate-500">
          Copies every day LG still has into the app's database, so it stays available if LG stops answering. The first sync can take a few minutes.
        </p>
        <div v-if="sync.running || sync.message" class="mt-3">
          <div
            class="h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            :aria-valuenow="Math.round(sync.progress * 100)"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Sync progress"
          >
            <div
              :class="['h-full rounded-full bg-brand transition-[width] duration-500', sync.running && sync.progress === 0 && 'w-1/3 animate-pulse']"
              :style="sync.progress ? { width: `${sync.progress * 100}%` } : undefined"
            />
          </div>
          <p class="mt-1.5 text-xs text-slate-600" aria-live="polite">{{ sync.message }}</p>
        </div>
        <div class="mt-3 flex flex-wrap gap-2">
          <Button v-if="!sync.running" variant="outline" :disabled="s.state === 'paused'" @click="syncMissing"><RefreshCw />Sync missing data</Button>
          <Button v-else variant="outline" :disabled="sync.stop" @click="sync.stop = true"><Square />Stop</Button>
        </div>
      </div>

      <!-- Disconnect -->
      <div v-if="s.isOwner && s.state !== 'not_connected'" class="mt-6 border-t border-slate-100 pt-4">
        <Button variant="ghost" size="sm" class="text-red-600 hover:bg-red-50 hover:text-red-700" @click="confirmDisconnect = true">
          <Unlink />Disconnect LG account
        </Button>
      </div>
    </template>

    <Dialog v-model:open="confirmDisconnect" title="Disconnect your LG account?">
      <p class="text-sm text-slate-600">
        The server stops reading hourly energy from LG and deletes the saved password. Energy already saved is kept, and you can connect again any time.
      </p>
      <template #footer>
        <Button variant="ghost" :disabled="busy === 'disconnect'" @click="confirmDisconnect = false">Cancel</Button>
        <Button variant="destructive" :loading="busy === 'disconnect'" @click="disconnect"><Unlink />Disconnect</Button>
      </template>
    </Dialog>
  </Panel>
</template>
