<template>
  <div class="hourly">
    <div v-if="notice" class="notice">
      <q-icon name="info" size="18px" />{{ notice }}
    </div>

    <UsageTable
      v-if="mode === 'table'"
      :rows="rows"
      :max-height="height"
      :aria-label="`Energy by hour, ${title}`"
    />
    <BarChart
      v-else
      :bars="bars"
      unit="kWh"
      :height="height"
      :empty-text="has('none') && !has('lg') && !has('supabase') ? 'No AC use recorded' : 'No AC use this day'"
      :aria-label="`Energy by hour, ${title}`"
    >
      <template #tooltip="{ bar }">
        <div class="bc-tt-title">{{ fmtHourRange(bar.key) }}</div>
        <div class="bc-tt-value">{{ bar.value == null ? 'No data' : `${fmtNumber(bar.value, 2)} kWh` }}</div>
        <div v-if="bar.meta.operationSec" class="bc-tt-sub">AC ran {{ Math.round(bar.meta.operationSec / 60) }} min</div>
        <div class="bc-tt-sub">{{ sourceLabel(bar.meta.source) }}</div>
      </template>
    </BarChart>

    <div class="legend" aria-label="Legend">
      <span><i class="swatch swatch--solid" />{{ day.source === 'lg' ? 'From LG' : 'Saved from LG' }}</span>
      <span v-if="has('recorder')"><i class="swatch swatch--estimate" />Recorder estimate</span>
      <span v-if="has('none')"><i class="swatch swatch--none" />No data</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import BarChart from 'src/components/charts/BarChart.vue'
import UsageTable from './UsageTable.vue'
import { fmtDate, fmtHourRange, fmtHourShort, fmtNumber } from 'src/lib/format'
import { hourlyNotice, sourceLabel } from 'src/lib/energy'

/**
 * One day by hour (server's hourly answer): a notice when it isn't live LG
 * data, then a bar chart or a table, then the legend.
 */
const props = defineProps({
  day: { type: Object, required: true },
  /** chart | table */
  mode: { type: String, default: 'chart' },
  height: { type: Number, default: 260 },
})

const title = computed(() => fmtDate(props.day.date))
const notice = computed(() => hourlyNotice(props.day))
const has = (s) => props.day.hours.some((h) => h.source === s)

const bars = computed(() =>
  props.day.hours.map((h) => ({
    key: h.hour,
    label: fmtHourShort(h.hour),
    value: h.energyWh == null ? null : h.energyWh / 1000,
    variant: h.source === 'recorder' ? 'estimate' : 'solid',
    ariaLabel: `${fmtHourRange(h.hour)}: ${h.energyWh == null ? 'no data' : `${fmtNumber(h.energyWh / 1000, 2)} kWh`}`,
    meta: h,
  })),
)
const rows = computed(() =>
  props.day.hours.map((h) => ({
    key: h.hour,
    label: fmtHourRange(h.hour),
    value: h.energyWh == null ? null : h.energyWh / 1000,
    estimate: h.source === 'recorder',
    note: sourceLabel(h.source),
  })),
)
</script>

<style scoped>
.hourly {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.notice {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  background: var(--tone-warning-bg);
  color: var(--app-ink);
  font-size: 13px;
  line-height: 1.45;
}
.notice .q-icon {
  color: var(--tone-warning);
  margin-top: 1px;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12.5px;
  color: var(--app-muted);
}
.legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  display: inline-block;
}
.swatch--solid {
  background: var(--tone-energy);
}
.swatch--estimate {
  background: repeating-linear-gradient(45deg, var(--tone-estimate) 0 3px, var(--tone-energy) 3px 4px);
}
.swatch--none {
  height: 0;
  border-top: 2px dashed var(--app-faint);
  border-radius: 0;
}
</style>
