<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { AirVent, Check, ChevronRight, CircleDot, KeyRound, RefreshCw, Snowflake } from 'lucide-vue-next'
import { useAuthStore } from 'src/stores/authStore'
import { useDeviceStore } from 'src/stores/deviceStore'
import { lgThinqApi } from 'src/services/lgThinqApi'
import { fmtDeviceType } from 'src/lib/format'
import { cn } from 'src/lib/utils'
import { Badge, Button, EmptyState, ErrorState, IconButton, PageHeader, Skeleton } from 'src/components/ui'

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

<template>
  <div class="mx-auto w-full max-w-4xl">
    <PageHeader title="Choose your aircon" subtitle="Devices on your LG ThinQ account.">
      <template #actions>
        <IconButton label="Reload devices" variant="outline" :loading="loading" @click="load"><RefreshCw /></IconButton>
      </template>
    </PageHeader>

    <!-- Loading -->
    <div v-if="loading && !devices.length" class="grid gap-4 sm:grid-cols-2" aria-busy="true" aria-label="Loading devices">
      <div v-for="i in 2" :key="i" class="panel flex items-center gap-4 p-5">
        <Skeleton class="size-14 rounded-2xl" />
        <div class="flex-1 space-y-2">
          <Skeleton class="h-4 w-40" />
          <Skeleton class="h-3 w-24" />
        </div>
      </div>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="panel p-2">
      <ErrorState
        :title="error.kind === 'auth' ? 'LG ThinQ rejected your token' : `Couldn't load your devices`"
        :message="error.kind === 'auth' ? 'It may have expired or been deleted. Add a new Personal Access Token to continue.' : error.message"
        :retryable="error.kind !== 'auth'"
        :retrying="loading"
        @retry="load"
      />
      <div v-if="error.kind === 'auth'" class="-mt-4 flex justify-center pb-8">
        <Button :as="RouterLink" to="/login?step=setup"><KeyRound />Update token</Button>
      </div>
    </div>

    <!-- Empty -->
    <div v-else-if="!devices.length" class="panel p-2">
      <EmptyState
        :icon="AirVent"
        title="No devices on this LG account"
        description="Add your aircon in the LG ThinQ app first, then reload. Check that the token belongs to the same LG account."
      >
        <Button variant="outline" :loading="loading" @click="load"><RefreshCw />Reload</Button>
      </EmptyState>
    </div>

    <!-- Devices -->
    <ul v-else class="grid gap-4 sm:grid-cols-2">
      <li v-for="d in sorted" :key="d.deviceId">
        <button
          type="button"
          :aria-current="d.deviceId === currentId ? 'true' : undefined"
          :class="
            cn(
              'panel focus-ring group flex w-full cursor-pointer items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-xl',
              d.deviceId === currentId && 'ring-2 ring-sky-400',
            )
          "
          @click="choose(d)"
        >
          <span
            :class="
              cn(
                'flex size-14 shrink-0 items-center justify-center rounded-2xl',
                isAc(d) ? 'bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-blue-600/25' : 'bg-slate-100 text-slate-500',
              )
            "
          >
            <component :is="isAc(d) ? Snowflake : CircleDot" class="size-7" aria-hidden="true" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2">
              <span class="truncate text-base font-semibold text-ink">{{ d.deviceInfo.alias || 'Unnamed device' }}</span>
              <Badge v-if="d.deviceId === currentId" variant="info"><Check />Current</Badge>
            </span>
            <span class="mt-0.5 block truncate text-sm text-slate-500">{{ fmtDeviceType(d.deviceInfo.deviceType) }}</span>
            <span class="mt-2 flex items-center gap-2">
              <Badge :variant="d.deviceInfo.reportable ? 'success' : 'neutral'">{{ d.deviceInfo.reportable ? 'Active' : 'Inactive' }}</Badge>
              <span class="truncate font-mono text-[11px] text-slate-400">{{ d.deviceInfo.modelName }}</span>
            </span>
          </span>
          <ChevronRight class="size-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-500" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>
</template>
