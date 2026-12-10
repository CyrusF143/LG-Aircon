<script setup>
import { computed, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useTimestamp } from '@vueuse/core'
import { ArrowLeftRight, Copy, Snowflake } from 'lucide-vue-next'
import { useDeviceStore } from 'src/stores/deviceStore'
import { useDeviceStatus } from 'src/composables/useDeviceStatus'
import { usePageRefresh } from 'src/composables/usePageRefresh'
import { useLgStatus } from 'src/composables/useLgStatus'
import { toast } from 'src/composables/useToast'
import { stateGroups } from 'src/lib/device'
import { fmtAgo } from 'src/lib/format'
import { Button, ErrorState, IconButton, PageHeader, Panel, Skeleton, StatusPill } from 'src/components/ui'
import LgAccountCard from 'src/components/device/LgAccountCard.vue'

/** The monitored aircon: its details, every live reading, and the LG account link. */
const deviceStore = useDeviceStore()
const device = computed(() => deviceStore.selectedDevice)

const status = useDeviceStatus()
const lg = useLgStatus()
const { markUpdated } = usePageRefresh(() => Promise.all([status.refresh(), lg.refresh()]))
watch(status.updatedAt, (t) => t && markUpdated())
const now = useTimestamp({ interval: 30_000 })

const info = computed(() => [
  { label: 'Name', value: device.value?.name },
  { label: 'Type', value: device.value?.type },
  { label: 'Model', value: device.value?.model },
  { label: 'Device ID', value: device.value?.deviceId, mono: true, copy: true },
])
const groups = computed(() => stateGroups(status.raw.value))

async function copy(value) {
  try {
    await navigator.clipboard.writeText(value)
    toast.success('Copied to clipboard')
  } catch {
    toast.error("Couldn't copy")
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader title="Device" subtitle="The aircon you are monitoring and its LG connection.">
      <template #actions>
        <Button variant="outline" :as="RouterLink" to="/devices"><ArrowLeftRight />Change device</Button>
      </template>
    </PageHeader>

    <div class="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
      <Panel title="Device info">
        <template #actions>
          <span class="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-blue-600/25">
            <Snowflake class="size-5" aria-hidden="true" />
          </span>
        </template>
        <dl class="divide-y divide-slate-100">
          <div v-for="r in info" :key="r.label" class="flex items-center justify-between gap-4 py-3">
            <dt class="shrink-0 text-sm text-slate-500">{{ r.label }}</dt>
            <dd class="flex min-w-0 items-center gap-1 text-sm font-medium text-ink">
              <span :class="['truncate', r.mono && 'font-mono text-xs']">{{ r.value || '—' }}</span>
              <IconButton v-if="r.copy && r.value" label="Copy device ID" size="icon-sm" @click="copy(r.value)"><Copy /></IconButton>
            </dd>
          </div>
        </dl>
      </Panel>

      <LgAccountCard />
    </div>

    <Panel title="Live readings" :description="status.updatedAt.value ? `Everything LG reports · updated ${fmtAgo(status.updatedAt.value, now)}` : 'Everything LG reports right now'">
      <template v-if="status.pill.value" #actions>
        <StatusPill :status="status.pill.value.status" :label="status.pill.value.label" />
      </template>

      <ErrorState
        v-if="status.error.value && !groups.length"
        inline
        :title="status.error.value.kind === 'auth' ? 'LG ThinQ rejected your token' : `Couldn't get the readings`"
        :message="status.error.value.message"
        :retryable="status.error.value.kind !== 'auth'"
        :retrying="status.loading.value"
        @retry="status.refresh"
      />
      <div v-else-if="!groups.length && status.loading.value" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
        <Skeleton v-for="i in 6" :key="i" class="h-28 rounded-2xl" />
      </div>
      <p v-else-if="!groups.length" class="text-sm text-slate-500">LG didn't report any readings.</p>

      <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <section v-for="g in groups" :key="g.key" class="min-w-0 rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-100">
          <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ g.label }}</h3>
          <dl class="mt-2 space-y-1.5">
            <div v-for="r in g.rows" :key="r.key" class="flex items-baseline justify-between gap-3 text-sm">
              <dt class="min-w-0 text-slate-600">{{ r.label }}</dt>
              <dd class="shrink-0 text-right font-medium text-ink tabular-nums">{{ r.value }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </Panel>
  </div>
</template>
