<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useStorage } from '@vueuse/core'
import { BarChart3, CalendarCheck, Clock, Flame, KeyRound, ReceiptText, Sigma, Table2, Zap } from 'lucide-vue-next'
import { useDeviceStore } from 'src/stores/deviceStore'
import { useHourlyEnergy } from 'src/composables/useHourlyEnergy'
import { useEnergyUsage } from 'src/composables/useEnergyUsage'
import { usePageRefresh } from 'src/composables/usePageRefresh'
import {
  MAX_DAILY_DAYS,
  MAX_MONTHS,
  billStats,
  daysBetween,
  isAirconType,
  isoDay,
  isoMonth,
  monthsBetween,
  parseKey,
  startOfDay,
  startOfMonth,
  ym,
  ymd,
} from 'src/lib/energy'
import { fmtDate, fmtHourRange, fmtNumber, fmtMonth } from 'src/lib/format'
import { Button, EmptyState, ErrorState, PageHeader, Panel, SegmentedControl, Skeleton, StatTile } from 'src/components/ui'
import BarChart from 'src/components/charts/BarChart.vue'
import UsageTable from 'src/components/charts/UsageTable.vue'
import HourlyView from 'src/components/energy/HourlyView.vue'
import DayField from 'src/components/energy/DayField.vue'
import DayRangeField from 'src/components/energy/DayRangeField.vue'
import MonthRangeField from 'src/components/energy/MonthRangeField.vue'
import BillCalculatorDialog from 'src/components/billing/BillCalculatorDialog.vue'

/**
 * Energy over time: one day by hour (air conditioners), days, or months.
 * The view and dates live in the URL (?view=daily&from=…&to=…), so a day
 * opened from the daily chart can be left with the Back button.
 */
const route = useRoute()
const router = useRouter()
const deviceStore = useDeviceStore()

const isAircon = computed(() => isAirconType(deviceStore.selectedDevice?.type))
const today = startOfDay(new Date())
const thisMonth = startOfMonth(today)

// ---- URL state (validated, with defaults) ----
const view = computed(() => {
  const v = route.query.view
  if (v === 'hourly' && isAircon.value) return 'hourly'
  return v === 'monthly' ? 'monthly' : 'daily'
})
const day = computed(() => {
  const d = parseKey(route.query.date)
  return isoDay(d && d <= today ? d : today)
})
const days = computed(() => {
  const a = parseKey(route.query.from)
  const b = parseKey(route.query.to)
  const ok = a && b && a <= b && b <= today && daysBetween(a, b) <= MAX_DAILY_DAYS
  return ok ? { from: isoDay(a), to: isoDay(b) } : { from: isoDay(thisMonth), to: isoDay(today) }
})
const months = computed(() => {
  const a = parseKey(route.query.from)
  const b = parseKey(route.query.to)
  const ok = a && b && a <= b && b <= thisMonth && monthsBetween(a, b) <= MAX_MONTHS
  return ok ? { from: isoMonth(a), to: isoMonth(b) } : { from: isoMonth(new Date(today.getFullYear(), 0, 1)), to: isoMonth(thisMonth) }
})

/** Change the URL state. `push` keeps a history entry (view switch, drill-down). */
function go(query, push = false) {
  router[push ? 'push' : 'replace']({ query })
}
const viewModel = computed({
  get: () => view.value,
  set: (v) => go({ view: v }, true),
})
const dayModel = computed({ get: () => day.value, set: (d) => go({ view: 'hourly', date: d }) })
const daysModel = computed({ get: () => days.value, set: (r) => go({ view: 'daily', ...r }) })
const monthsModel = computed({ get: () => months.value, set: (r) => go({ view: 'monthly', ...r }) })

const viewOptions = computed(() => [
  ...(isAircon.value ? [{ value: 'hourly', label: 'Hourly' }] : []),
  { value: 'daily', label: 'Daily' },
  { value: 'monthly', label: 'Monthly' },
])
const mode = useStorage('aircon-energy-mode', 'chart') // chart | table
const modeOptions = [
  { value: 'chart', label: 'Chart', icon: BarChart3 },
  { value: 'table', label: 'Table', icon: Table2 },
]

// ---- Data ----
const hourly = useHourlyEnergy(() => (view.value === 'hourly' ? day.value : null))
const usageParams = computed(() => {
  if (view.value === 'daily') {
    return { period: 'DAILY', startDate: ymd(parseKey(days.value.from)), endDate: ymd(parseKey(days.value.to)) }
  }
  if (view.value === 'monthly') {
    return { period: 'MONTHLY', startDate: ym(parseKey(months.value.from)), endDate: ym(parseKey(months.value.to)) }
  }
  return null
})
const usage = useEnergyUsage(usageParams)

// The AI page reads the last daily/monthly range from the store.
watch(
  usageParams,
  (p) => p && deviceStore.setDateRange({ startDate: p.startDate, endDate: p.endDate }, p.period),
  { immediate: true },
)

const { markUpdated } = usePageRefresh(() => (view.value === 'hourly' ? hourly.refresh() : usage.refresh()))
watch([hourly.day, usage.points], ([d, p]) => (d || p) && markUpdated())

const loading = computed(() => (view.value === 'hourly' ? hourly.loading.value : usage.loading.value))
const error = computed(() => (view.value === 'hourly' ? hourly.error.value : usage.error.value))
const hasData = computed(() => (view.value === 'hourly' ? !!hourly.day.value : !!usage.points.value?.length))
const retry = () => (view.value === 'hourly' ? hourly.refresh() : usage.refresh())

// ---- Summary tiles ----
const kwh = (wh) => fmtNumber(wh / 1000, 2)
const tiles = computed(() => {
  if (view.value === 'hourly') {
    const s = hourly.summary.value
    if (!s) return null
    const run = s.runSec ? `AC ran ${Math.floor(s.runSec / 3600)} h ${Math.round((s.runSec % 3600) / 60)} min` : `of ${s.reported} hours with data`
    return [
      { label: 'Total', value: kwh(s.totalWh), unit: 'kWh', icon: Sigma, tone: 'energy', caption: fmtDate(day.value) },
      { label: 'Avg / active hour', value: kwh(s.avgWh), unit: 'kWh', icon: Zap, tone: 'brand', caption: 'Hours with use only' },
      { label: 'Peak hour', value: s.peak ? kwh(s.peak.wh) : '—', unit: s.peak ? 'kWh' : '', icon: Flame, tone: 'temp', caption: s.peak ? fmtHourRange(s.peak.hour) : 'No use' },
      { label: 'Hours active', value: String(s.active), icon: Clock, tone: 'cost', caption: run },
    ]
  }
  const s = usage.summary.value
  if (!s) return null
  const monthly = view.value === 'monthly'
  const fmtKey = (p) => (monthly ? fmtMonth(p.date) : fmtDate(p.date))
  return [
    { label: 'Total', value: kwh(s.totalWh), unit: 'kWh', icon: Sigma, tone: 'energy', caption: rangeText.value },
    { label: monthly ? 'Avg / active month' : 'Avg / active day', value: kwh(s.avgWh), unit: 'kWh', icon: Zap, tone: 'brand', caption: monthly ? 'Months with use only' : 'Days with use only' },
    { label: monthly ? 'Peak month' : 'Peak day', value: s.peak ? kwh(s.peak.wh) : '—', unit: s.peak ? 'kWh' : '', icon: Flame, tone: 'temp', caption: s.peak ? fmtKey(s.peak) : 'No use' },
    { label: monthly ? 'Months active' : 'Days active', value: String(s.active), icon: CalendarCheck, tone: 'cost', caption: `of ${s.count} ${monthly ? 'months' : 'days'} reported` },
  ]
})

const rangeText = computed(() => {
  if (view.value === 'hourly') return fmtDate(day.value)
  const r = view.value === 'daily' ? days.value : months.value
  const f = view.value === 'daily' ? fmtDate : fmtMonth
  return r.from === r.to ? f(r.from) : `${f(r.from)} – ${f(r.to)}`
})

// ---- Daily / monthly chart ----
const canOpenDay = computed(() => view.value === 'daily' && isAircon.value)
const seriesBars = computed(() =>
  (usage.points.value || []).map((p) => {
    const monthly = view.value === 'monthly'
    return {
      key: p.key,
      date: p.date,
      label: monthly ? p.date.toLocaleDateString('en-PH', { month: 'short' }) : String(p.date.getDate()),
      value: p.wh / 1000,
      title: monthly ? fmtMonth(p.date) : p.date.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' }),
      lines: canOpenDay.value ? ['Click to see its hours'] : [],
    }
  }),
)
function openDay(bar) {
  if (canOpenDay.value) go({ view: 'hourly', date: isoDay(bar.date) }, true)
}

// ---- Bill calculator (daily / monthly ranges) ----
const showBill = ref(false)
const stats = computed(() => (view.value === 'hourly' ? null : billStats(usage.summary.value)))
// Saved bills keep the "YYYY/MM/DD – YYYY/MM/DD" / "YYYY/MM – YYYY/MM" text.
const storedRange = computed(() => {
  const r = view.value === 'daily' ? days.value : months.value
  return `${r.from.replace(/-/g, '/')} – ${r.to.replace(/-/g, '/')}`
})
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader title="Energy" :subtitle="`How much power your aircon used · ${rangeText}`">
      <template #actions>
        <Button v-if="view !== 'hourly'" variant="outline" :disabled="!stats || !stats.daysActive" @click="showBill = true">
          <ReceiptText />Calculate bill
        </Button>
      </template>
    </PageHeader>

    <!-- Controls -->
    <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <SegmentedControl v-model="viewModel" :options="viewOptions" label="Period" />
      <DayField v-if="view === 'hourly'" v-model="dayModel" />
      <DayRangeField v-else-if="view === 'daily'" v-model="daysModel" />
      <MonthRangeField v-else v-model="monthsModel" />
    </div>

    <!-- Summary -->
    <div v-if="tiles || loading" class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" :aria-busy="!tiles">
      <template v-if="tiles">
        <StatTile v-for="t in tiles" :key="t.label" v-bind="t" />
      </template>
      <template v-else>
        <StatTile v-for="l in ['Total', 'Average', 'Peak', 'Active']" :key="l" :label="l" loading />
      </template>
    </div>

    <!-- Chart / table -->
    <Panel :title="view === 'hourly' ? 'By hour' : view === 'daily' ? 'By day' : 'By month'" :description="rangeText">
      <template #actions>
        <SegmentedControl v-model="mode" :options="modeOptions" label="Show as" icon-only size="sm" />
      </template>

      <Skeleton v-if="loading && !hasData" class="h-[260px] w-full rounded-xl" />

      <div v-else-if="error && !hasData">
        <ErrorState
          :title="view === 'hourly' ? `Couldn't load this day's hours` : `Couldn't load energy use`"
          :message="error.message"
          :retryable="error.kind !== 'auth'"
          :retrying="loading"
          @retry="retry"
        />
        <div v-if="error.kind === 'auth'" class="-mt-4 flex justify-center pb-6">
          <Button :as="RouterLink" to="/login?step=setup"><KeyRound />Update token</Button>
        </div>
      </div>

      <HourlyView v-else-if="view === 'hourly' && hourly.day.value" :day="hourly.day.value" :mode="mode" />

      <template v-else-if="seriesBars.length">
        <UsageTable
          v-if="mode === 'table'"
          :rows="seriesBars.map((b) => ({ ...b, label: b.title }))"
          :period-label="view === 'monthly' ? 'Month' : 'Day'"
          :caption="`Energy by ${view === 'monthly' ? 'month' : 'day'}, ${rangeText}`"
          :selectable="canOpenDay"
          select-label="Show hours for"
          @select="openDay"
        />
        <BarChart
          v-else
          :bars="seriesBars"
          :selectable="canOpenDay"
          :aria-label="`Energy by ${view === 'monthly' ? 'month' : 'day'}, ${rangeText}`"
          @select="openDay"
        />
        <p v-if="canOpenDay" class="mt-3 text-xs text-slate-500">Select a day to see it hour by hour.</p>
      </template>

      <EmptyState
        v-else
        :icon="BarChart3"
        title="No energy data for this period"
        description="LG has nothing for these dates yet. Try another range."
      />
    </Panel>

    <BillCalculatorDialog
      v-if="stats"
      v-model:open="showBill"
      :stats="stats"
      :date-range="storedRange"
      @saved="router.push('/billing')"
    />
  </div>
</template>
