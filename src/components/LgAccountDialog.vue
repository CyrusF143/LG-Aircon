<template>
  <q-dialog v-model="open" :maximized="$q.screen.lt.sm" @show="loadStatus">
    <DialogShell title="LG account" subtitle="Hourly AC energy straight from LG" icon="link" tone="energy" width="440px">
      <p class="lg-intro">
        Connect the account you use in the LG ThinQ app. Your password is stored encrypted on the server and is never shown again.
      </p>

      <div v-if="loading" class="flex flex-center q-pa-lg">
        <q-spinner-dots size="32px" color="primary" />
      </div>

      <template v-else>
        <div v-if="!status.isOwner" class="lg-note">
          <q-icon name="group" size="18px" />
          An LG account is already connected by another user of this app.
        </div>

        <!-- Connected / paused -->
        <div v-else-if="status.state === 'connected' || status.state === 'paused'" class="lg-section">
          <div class="lg-status">
            <IconTile
              :icon="status.state === 'paused' ? 'pause_circle' : 'check_circle'"
              :tone="status.state === 'paused' ? 'warning' : 'positive'"
            />
            <div class="lg-status-text">
              <StatusPill
                :label="status.state === 'paused' ? 'Paused' : 'Connected'"
                :tone="status.state === 'paused' ? 'warning' : 'positive'"
                dot
              />
              <div class="lg-status-sub">{{ status.email }} · {{ status.deviceAlias }}</div>
            </div>
          </div>

          <div v-if="status.state === 'paused'" class="lg-note lg-note--warning">
            <q-icon name="schedule" size="18px" />
            <div>
              LG blocked a request, so the app stopped calling LG until
              <b>{{ formatTime(status.cooldownUntil) }}</b>. Saved data is used meanwhile.
              <div class="q-mt-xs">
                <q-btn flat dense no-caps color="primary" label="Retry now" :loading="busy === 'retry'" @click="retry" />
              </div>
            </div>
          </div>

          <div class="lg-sync">
            <div class="lg-sync-title">Sync missing data</div>
            <div class="lg-sync-text">
              Copies every day LG still has into the app's database, so it stays available if LG stops answering.
              The first sync can take a few minutes.
            </div>
            <template v-if="sync.running || sync.message">
              <q-linear-progress
                :value="sync.progress"
                rounded
                size="8px"
                color="primary"
                track-color="grey-3"
                class="q-mt-sm q-mb-xs"
                :indeterminate="sync.running && sync.progress === 0"
              />
              <div class="text-caption text-muted">{{ sync.message }}</div>
            </template>
            <div class="q-mt-sm">
              <q-btn
                v-if="!sync.running"
                unelevated
                color="primary"
                icon="sync"
                label="Sync missing data"
                :disable="status.state === 'paused'"
                @click="syncMissing"
              />
              <q-btn v-else outline color="primary" label="Stop" @click="sync.stop = true" />
            </div>
          </div>
        </div>

        <!-- Not connected / needs reconnect -->
        <div v-else class="lg-section">
          <div v-if="status.state === 'needs_reconnect'" class="lg-note lg-note--negative">
            <q-icon name="error" size="18px" />
            LG no longer accepts the saved password. Enter it again to reconnect.
          </div>
          <q-form class="lg-form" @submit.prevent="connect">
            <q-input v-model="email" type="email" label="LG account email" outlined autocomplete="username">
              <template #prepend><q-icon name="mail" /></template>
            </q-input>
            <q-input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              label="LG account password"
              outlined
              autocomplete="current-password"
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
            <q-btn
              type="submit"
              unelevated
              color="primary"
              label="Connect"
              class="full-width"
              :loading="busy === 'connect'"
              :disable="!email || !password"
            />
          </q-form>
        </div>
      </template>

      <template v-if="!loading && status.isOwner && status.state !== 'not_connected'" #actions>
        <q-btn flat color="negative" icon="link_off" label="Disconnect" :loading="busy === 'disconnect'" @click="disconnect" />
        <q-space />
        <q-btn v-close-popup flat label="Close" class="text-muted" />
      </template>
    </DialogShell>
  </q-dialog>
</template>

<script setup>
import DialogShell from 'src/components/ui/DialogShell.vue';
import IconTile from 'src/components/ui/IconTile.vue';
import StatusPill from 'src/components/ui/StatusPill.vue';
import { ref, reactive, computed } from 'vue';
import { useQuasar } from 'quasar';
import { lgAccountApi, acEnergyApi } from 'src/services/acEnergyApi';

const props = defineProps({ modelValue: { type: Boolean, default: false } });
const emit = defineEmits(['update:modelValue']);
const open = computed({ get: () => props.modelValue, set: (v) => emit('update:modelValue', v) });

const $q = useQuasar();
const loading = ref(false);
const busy = ref('');
const status = ref({ state: 'not_connected', isOwner: true });
const email = ref('');
const password = ref('');
const showPassword = ref(false);
const sync = reactive({ running: false, stop: false, progress: 0, message: '' });

const notifyError = (err) => $q.notify({ type: 'negative', message: err.message, icon: 'error' });
const formatTime = (iso) => (iso ? new Date(iso).toLocaleString() : '');

async function loadStatus() {
  loading.value = true;
  try {
    status.value = await lgAccountApi.status();
    if (status.value.email) email.value = status.value.email;
  } catch (err) {
    notifyError(err);
  } finally {
    loading.value = false;
  }
}

async function connect() {
  busy.value = 'connect';
  try {
    status.value = await lgAccountApi.connect(email.value.trim(), password.value);
    $q.notify({ type: 'positive', message: 'LG account connected', icon: 'check_circle' });
  } catch (err) {
    notifyError(err);
  } finally {
    password.value = ''; // never keep it in the page
    busy.value = '';
  }
}

async function disconnect() {
  busy.value = 'disconnect';
  try {
    status.value = await lgAccountApi.disconnect();
    sync.message = '';
    $q.notify({ type: 'info', message: 'LG account disconnected. Saved data is kept.' });
  } catch (err) {
    notifyError(err);
  } finally {
    busy.value = '';
  }
}

async function retry() {
  busy.value = 'retry';
  try {
    status.value = await lgAccountApi.retry();
    $q.notify(status.value.state === 'connected'
      ? { type: 'positive', message: 'LG is answering again' }
      : { type: 'warning', message: status.value.lastError || 'LG is still not answering' });
  } catch (err) {
    notifyError(err);
  } finally {
    busy.value = '';
  }
}

async function syncMissing() {
  Object.assign(sync, { running: true, stop: false, progress: 0, message: 'Checking which days are missing…' });
  let saved = 0;
  try {
    for (;;) {
      const r = await acEnergyApi.syncMissing();
      if (r.busy) { sync.message = 'A sync is already running on the server.'; break; }
      saved += r.savedDays;
      const doneDays = Math.max(0, r.totalDays - r.remainingDays);
      sync.progress = r.totalDays ? doneDays / r.totalDays : 1;
      sync.message = r.done
        ? `Up to date. ${saved} day(s) saved this time; history starts ${r.historyStarts}.`
        : `${doneDays} of ${r.totalDays} days saved…`;
      if (r.done || sync.stop) break;
    }
    if (sync.stop) sync.message += ' Stopped — press again to continue.';
  } catch (err) {
    sync.message = `Stopped: ${err.message}`;
    notifyError(err);
    if (err.kind === 'COOLDOWN' || err.kind === 'NEEDS_RECONNECT') await loadStatus();
  } finally {
    sync.running = false;
  }
}
</script>

<style scoped>
.lg-intro {
  margin: 0 0 16px;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--app-muted);
}
.lg-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.lg-status {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--app-border);
  background: var(--app-surface-2);
}
.lg-status-text {
  min-width: 0;
}
.lg-status-sub {
  margin-top: 4px;
  font-size: 13px;
  color: var(--app-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lg-note {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--app-surface-3);
  font-size: 13px;
  line-height: 1.45;
  color: var(--app-ink);
}
.lg-note--warning {
  background: var(--tone-warning-bg);
}
.lg-note--warning > .q-icon {
  color: var(--tone-warning);
}
.lg-note--negative {
  background: var(--tone-negative-bg);
}
.lg-note--negative > .q-icon {
  color: var(--tone-negative);
}
.lg-sync-title {
  font-size: 14px;
  font-weight: 650;
  color: var(--app-ink);
}
.lg-sync-text {
  margin-top: 2px;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--app-muted);
}
.lg-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
