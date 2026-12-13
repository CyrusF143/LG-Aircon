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
        <div v-if="bar.split" class="bc-tt-split">
          <span><i class="dot dot--grid" />Grid {{ fmtNumber(bar.split.gridKwh, 2) }}</span>
          <span><i class="dot dot--sun" />Solar {{ fmtNumber(bar.split.solarKwh, 2) }}</span>
        </div>
        <div v-if="bar.split?.estimated" class="bc-tt-sub">Solar share from the day's average</div>
        <div class="bc-tt-sub">{{ sourceLabel(bar.meta.source) }}</div>
      </template>
    </BarChart>

    <div class="legend" aria-label="Legend">
      <template v-if="solarOn">
        <span><i class="swatch swatch--grid" />From grid <b>{{ fmtNumber(splitTotals.grid, 2) }} kWh</b></span>
        <span><i class="swatch swatch--sun" />From solar &amp; battery <b>{{ fmtNumber(splitTotals.solar, 2) }} kWh</b></span>
      </template>
      <span v-else><i class="swatch swatch--solid" />{{ day.source === 'lg' ? 'From LG' : 'Saved from LG' }}</span>
      <span v-if="has('recorder')"><i class="swatch swatch--estimate" />Recorder estimate</span>
      <span v-if="has('none')"><i class="swatch swatch--none" />No data</span>
    </div>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import BarChart from 'src/components/charts/BarChart.vue'
import UsageTable from './UsageTable.vue'
import { fmtDate, fmtHourRange, fmtHourShort, fmtNumber } from 'src/lib/format'
import { hourlyNotice, sourceLabel } from 'src/lib/energy'
import { useRequest } from 'src/composables/useRequest'
import { solarBillingApi } from 'src/services/acEnergyApi'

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
/** split: { grid, solar } kWh for the day once solar data is in, else null. */
const emit = defineEmits(['split'])

const title = computed(() => fmtDate(props.day.date))
const notice = computed(() => hourlyNotice(props.day))
const has = (s) => props.day.hours.some((h) => h.source === s)

// ---- Grid vs solar (house's grid share per hour, from the solar inverter) ----
// Each hour's AC energy is split by how much of the house's power came from
// the grid in that hour. Without solar data the bars stay single-colour.
const GRID_COLOR = '#db2777'
const SUN_COLOR = '#f59e0b'
const solar = useRequest((date) => solarBillingApi.hourly(date))
watch(
  () => props.day,
  (d) => d?.date && solar.run(d.date),
  { immediate: true },
)
const solarOn = computed(() => !!solar.data.value?.hasData && solar.data.value.date === props.day.date)
function splitOf(h) {
  if (!solarOn.value || !(h.energyWh > 0) || h.source === 'recorder') return null
  const s = solar.data.value.hours[h.hour]
  if (s?.gridShare == null) return null
  const kwh = h.energyWh / 1000
  return { gridKwh: kwh * s.gridShare, solarKwh: kwh * (1 - s.gridShare), estimated: s.estimated }
}
// Hours that can't be split (estimated from the recorder, no solar data)
// count as grid, so grid + solar equals the day's total.
const splitTotals = computed(() => {
  const untimed = (props.day.untimedWh || 0) / 1000 // LG energy with no hour: can't be split
  const t = props.day.hours.reduce(
    (t, h) => {
      const s = splitOf(h)
      if (s) return { ...t, grid: t.grid + s.gridKwh, solar: t.solar + s.solarKwh }
      const kwh = (h.energyWh || 0) / 1000
      return kwh > 0 ? { ...t, grid: t.grid + kwh, unsplitKwh: t.unsplitKwh + kwh } : t
    },
    { grid: 0, solar: 0, unsplitKwh: 0 },
  )
  return { ...t, grid: t.grid + untimed, unsplitKwh: t.unsplitKwh + untimed }
})
watch(
  () => (solarOn.value ? splitTotals.value : null),
  (t) => emit('split', t),
  { immediate: true },
)

const bars = computed(() =>
  props.day.hours.map((h) => {
    const split = splitOf(h)
    return {
      key: h.hour,
      label: fmtHourShort(h.hour),
      value: h.energyWh == null ? null : h.energyWh / 1000,
      variant: h.source === 'recorder' ? 'estimate' : 'solid',
      segments: split
        ? [
            { value: split.gridKwh, color: GRID_COLOR },
            { value: split.solarKwh, color: SUN_COLOR },
          ]
        : undefined,
      split,
      ariaLabel: `${fmtHourRange(h.hour)}: ${h.energyWh == null ? 'no data' : `${fmtNumber(h.energyWh / 1000, 2)} kWh`}${split ? `, ${fmtNumber(split.gridKwh, 2)} from the grid, ${fmtNumber(split.solarKwh, 2)} from solar` : ''}`,
      meta: h,
    }
  }),
)
const rows = computed(() =>
  props.day.hours.map((h) => ({
    key: h.hour,
    label: fmtHourRange(h.hour),
    value: h.energyWh == null ? null : h.energyWh / 1000,
    estimate: h.source === 'recorder',
    note: (() => {
      const s = splitOf(h)
      return s ? `Grid ${fmtNumber(s.gridKwh, 2)} · Solar ${fmtNumber(s.solarKwh, 2)}` : sourceLabel(h.source)
    })(),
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
.swatch--grid {
  background: #db2777;
}
.swatch--sun {
  background: #f59e0b;
}
.legend b {
  color: var(--app-ink);
  font-weight: 650;
}
.bc-tt-split {
  display: flex;
  gap: 10px;
  margin-top: 2px;
  font-size: 12px;
}
.dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 4px;
  border-radius: 50%;
}
.dot--grid {
  background: #db2777;
}
.dot--sun {
  background: #f59e0b;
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
