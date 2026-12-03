<template>
  <q-dialog v-model="open" @show="loadStatus">
    <q-card style="width: 420px; max-width: 92vw">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">LG account</div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section class="text-body2 text-grey-8">
        Connects the LG ThinQ app account so hourly AC energy comes straight from LG.
        Your password is stored encrypted on the server and is never shown again.
      </q-card-section>

      <q-card-section v-if="loading" class="row justify-center">
        <q-spinner size="32px" color="primary" />
      </q-card-section>

      <template v-else>
        <q-card-section v-if="!status.isOwner" class="q-pt-none">
          <q-banner rounded class="bg-grey-3">
            An LG account is already connected by another user of this app.
          </q-banner>
        </q-card-section>

        <!-- Connected / paused -->
        <q-card-section v-else-if="status.state === 'connected' || status.state === 'paused'" class="q-pt-none">
          <q-item class="q-px-none">
            <q-item-section avatar>
              <q-icon :name="status.state === 'paused' ? 'pause_circle' : 'check_circle'"
                :color="status.state === 'paused' ? 'warning' : 'positive'" size="28px" />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ status.state === 'paused' ? 'Paused' : 'Connected' }}</q-item-label>
              <q-item-label caption>{{ status.email }} · {{ status.deviceAlias }}</q-item-label>
            </q-item-section>
          </q-item>

          <q-banner v-if="status.state === 'paused'" rounded class="bg-orange-1 q-mb-sm">
            LG blocked a request, so the app stopped calling LG until
            <b>{{ formatTime(status.cooldownUntil) }}</b>. Saved data is used meanwhile.
            <template #action>
              <q-btn flat color="primary" label="Retry now" :loading="busy === 'retry'" @click="retry" />
            </template>
          </q-banner>

          <div class="q-mt-sm">
            <div class="text-subtitle2">Sync missing data</div>
            <div class="text-caption text-grey-7 q-mb-sm">
              Copies every day LG still has into the app's database, so it stays available if LG stops answering.
              The first sync can take a few minutes.
            </div>
            <template v-if="sync.running || sync.message">
              <q-linear-progress :value="sync.progress" rounded size="10px" class="q-mb-xs"
                :indeterminate="sync.running && sync.progress === 0" />
              <div class="text-caption">{{ sync.message }}</div>
            </template>
            <div class="row q-gutter-sm q-mt-xs">
              <q-btn v-if="!sync.running" color="primary" icon="sync" label="Sync missing data"
                :disable="status.state === 'paused'" @click="syncMissing" />
              <q-btn v-else outline color="primary" label="Stop" @click="sync.stop = true" />
            </div>
          </div>
        </q-card-section>

        <!-- Not connected / needs reconnect -->
        <q-card-section v-else class="q-pt-none">
          <q-banner v-if="status.state === 'needs_reconnect'" rounded class="bg-red-1 q-mb-md">
            LG no longer accepts the saved password. Enter it again to reconnect.
          </q-banner>
          <q-form @submit.prevent="connect" class="q-gutter-sm">
            <q-input v-model="email" type="email" label="LG account email" outlined dense autocomplete="username" />
            <q-input v-model="password" :type="showPassword ? 'text' : 'password'" label="LG account password"
              outlined dense autocomplete="current-password">
              <template #append>
                <q-icon :name="showPassword ? 'visibility_off' : 'visibility'" class="cursor-pointer"
                  @click="showPassword = !showPassword" />
              </template>
            </q-input>
            <q-btn type="submit" color="primary" label="Connect" :loading="busy === 'connect'"
              :disable="!email || !password" />
          </q-form>
        </q-card-section>

        <q-card-actions v-if="status.isOwner && status.state !== 'not_connected'" align="left" class="q-px-md q-pb-md">
          <q-btn flat dense color="negative" icon="link_off" label="Disconnect" :loading="busy === 'disconnect'"
            @click="disconnect" />
        </q-card-actions>
      </template>
    </q-card>
  </q-dialog>
</template>

<script setup>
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
