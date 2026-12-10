<script setup>
import { computed } from 'vue'
import { CalendarRange, CloudOff, CloudSun, Droplets, Snowflake, Thermometer } from 'lucide-vue-next'
import { fmtKwh } from 'src/lib/format'
import { Skeleton } from 'src/components/ui'

/**
 * What the AI sees: device, analysis period, weather and the period's usage.
 * `stats` is the legacy shape from billStats(): { total, average, daysActive, maxDayKwh }.
 */
const props = defineProps({
  deviceName: { type: String, default: '' },
  period: { type: String, default: '' },
  monthly: Boolean,
  weather: { type: Object, default: null },
  weatherLoading: Boolean,
  stats: { type: Object, default: null },
  statsLoading: Boolean,
})

const tiles = computed(() => {
  const s = props.stats
  if (!s) return []
  const unit = props.monthly ? 'month' : 'day'
  return [
    { label: 'Total', value: `${fmtKwh(+s.total)} kWh` },
    { label: `Avg / active ${unit}`, value: `${fmtKwh(+s.average)} kWh` },
    { label: `Active ${unit}s`, value: String(s.daysActive) },
    { label: `Peak ${unit}`, value: `${fmtKwh(+s.maxDayKwh)} kWh` },
  ]
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center gap-3">
      <span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-blue-600/25">
        <Snowflake class="size-[18px]" aria-hidden="true" />
      </span>
      <div class="min-w-0">
        <p class="truncate text-sm font-semibold text-ink">{{ deviceName || 'Your aircon' }}</p>
        <p class="flex items-center gap-1 text-xs text-slate-500">
          <CalendarRange class="size-3.5 shrink-0" aria-hidden="true" /><span class="truncate">{{ period }}</span>
        </p>
      </div>
    </div>

    <div v-if="statsLoading && !stats" class="grid grid-cols-2 gap-2" aria-busy="true">
      <Skeleton v-for="i in 4" :key="i" class="h-14 rounded-xl" />
    </div>
    <dl v-else-if="tiles.length" class="grid grid-cols-2 gap-2">
      <div v-for="t in tiles" :key="t.label" class="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-100">
        <dt class="text-[11px] font-medium text-slate-500">{{ t.label }}</dt>
        <dd class="mt-0.5 text-sm font-semibold text-ink tabular-nums">{{ t.value }}</dd>
      </div>
    </dl>
    <p v-else class="text-xs text-slate-500">No energy data for this period.</p>

    <div class="rounded-xl bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-inset ring-slate-100">
      <Skeleton v-if="weatherLoading && !weather" class="h-5 w-40" />
      <template v-else-if="weather">
        <p class="flex items-center gap-1.5 font-medium text-ink">
          <CloudSun class="size-4 shrink-0 text-temp" aria-hidden="true" /><span class="truncate">{{ weather.location }}</span>
        </p>
        <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
          <span class="inline-flex items-center gap-1"><Thermometer class="size-3.5" aria-hidden="true" />{{ weather.temperature }}°C</span>
          <span class="inline-flex items-center gap-1"><Droplets class="size-3.5" aria-hidden="true" />{{ weather.humidity }}%</span>
          <span>{{ weather.description }}</span>
        </p>
      </template>
      <p v-else class="flex items-center gap-1.5 text-xs text-slate-500">
        <CloudOff class="size-4" aria-hidden="true" />Weather unavailable
      </p>
    </div>

    <p class="text-xs leading-relaxed text-slate-500">
      The AI also sees your live aircon status, saved bills, recent chats and your knowledge base. Change the period on the Energy page.
    </p>
  </div>
</template>
