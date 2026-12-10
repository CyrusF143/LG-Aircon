<script setup>
import { computed } from 'vue'
import { Info } from 'lucide-vue-next'
import { fmtDate, fmtHourRange, fmtHourShort } from 'src/lib/format'
import { hourlyNotice, sourceLabel } from 'src/lib/energy'
import BarChart from 'src/components/charts/BarChart.vue'
import UsageTable from 'src/components/charts/UsageTable.vue'

/**
 * One day by hour (server's hourly answer): notice when it isn't live LG data,
 * then a bar chart or a table, then the legend.
 */
const props = defineProps({
  day: { type: Object, required: true },
  mode: { type: String, default: 'chart' }, // chart | table
  height: { type: Number, default: 260 },
})

const title = computed(() => fmtDate(props.day.date))
const notice = computed(() => hourlyNotice(props.day))
const has = (s) => props.day.hours.some((h) => h.source === s)

const bars = computed(() =>
  props.day.hours.map((h) => {
    const mins = h.operationSec ? Math.round(h.operationSec / 60) : 0
    return {
      key: h.hour,
      label: fmtHourShort(h.hour),
      value: h.energyWh == null ? null : h.energyWh / 1000,
      estimate: h.source === 'recorder',
      title: fmtHourRange(h.hour),
      lines: [mins ? `AC ran ${mins} min` : '', sourceLabel(h.source)].filter(Boolean),
      note: sourceLabel(h.source),
    }
  }),
)
</script>

<template>
  <div class="flex flex-col gap-3">
    <p
      v-if="notice"
      class="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800 ring-1 ring-inset ring-amber-100"
    >
      <Info class="mt-px size-4 shrink-0" aria-hidden="true" />{{ notice }}
    </p>

    <UsageTable
      v-if="mode === 'table'"
      :rows="bars.map((b) => ({ ...b, label: b.title }))"
      period-label="Hour"
      :caption="`Energy by hour, ${title}`"
    />
    <BarChart
      v-else
      :bars="bars"
      :height="height"
      :label-every="3"
      :aria-label="`Energy by hour, ${title}`"
      :empty-text="has('none') && !has('lg') && !has('supabase') ? 'No AC use recorded' : 'No AC use this day'"
    />

    <ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500" aria-label="Legend">
      <li class="inline-flex items-center gap-1.5">
        <span class="size-3 rounded-[3px] bg-energy" aria-hidden="true" />{{ day.source === 'lg' ? 'From LG' : 'Saved from LG' }}
      </li>
      <li v-if="has('recorder')" class="inline-flex items-center gap-1.5">
        <span
          class="size-3 rounded-[3px] bg-[repeating-linear-gradient(45deg,var(--color-energy)_0_2px,transparent_2px_5px)] ring-1 ring-inset ring-energy/40"
          aria-hidden="true"
        />Recorder estimate
      </li>
      <li v-if="has('none')" class="inline-flex items-center gap-1.5">
        <span class="w-3 border-t-2 border-dashed border-slate-300" aria-hidden="true" />No data
      </li>
    </ul>
  </div>
</template>
