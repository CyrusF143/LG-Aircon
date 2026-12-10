<template>
  <q-page class="app-container energy-page" :class="{ 'energy-page--fill': fill }" :style-fn="pageStyle">
    <div class="page-stack energy-stack fade-up">
      <PageHeader class="energy-head" title="Energy" :subtitle="phone ? '' : `How much power your aircon used · ${rangeText}`">
        <template #actions>
          <q-btn
            v-if="view !== 'hourly'"
            outline
            no-caps
            :dense="phone"
            :padding="phone ? '6px 12px' : undefined"
            color="primary"
            icon="receipt_long"
            label="Calculate bill"
            :disable="!stats || !stats.daysActive"
            @click="showBill = true"
          />
        </template>
      </PageHeader>

      <!-- Controls -->
      <div class="energy-controls">
        <SegmentedControl v-model="viewModel" :options="viewOptions" label="Period" class="energy-seg" />

        <RangeField
          v-if="view === 'hourly'"
          :label="fmtDate(day)"
          aria-label="Day"
          unit="day"
          :can-next="day < todayIso"
          @step="stepDay"
        >
          <template #default="{ close }">
            <RangeCalendar
              mode="single"
              :model-value="day"
              :months="calendarMonths"
              :billed-ranges="billedRanges"
              @update:model-value="(v) => { dayModel = v; close() }"
            />
          </template>
        </RangeField>

        <RangeField
          v-else-if="view === 'daily'"
          :label="rangeText"
          aria-label="Days"
          :unit="cycle.readingDay.value != null ? 'billing cycle' : 'period'"
          :hint="cycle.readingDay.value != null ? 'Paging selects that month\'s billing cycle' : 'Up to 32 days'"
          :can-next="days.to < todayIso"
          @step="stepDays"
        >
          <template #default="{ close }">
            <RangeCalendar
              :model-value="days"
              :months="calendarMonths"
              :max-days="MAX_DAILY_DAYS"
              :billed-ranges="billedRanges"
              @update:model-value="(v) => { go({ view: 'daily', ...v }); close() }"
              @page="onCalendarPage"
            />
          </template>
        </RangeField>

        <RangeField
          v-else
          :label="rangeText"
          aria-label="Months"
          unit="period"
          hint="Up to 24 months"
          :can-next="months.to < isoMonth(thisMonth)"
          @step="stepMonths"
        >
          <MonthRangePicker :model-value="monthsPicker" @update:model-value="onMonthsPicked" />
        </RangeField>

        <div v-if="view === 'daily' && cycle.loaded.value" class="energy-cycle">
          <CycleSetting
            :reading-day="cycle.readingDay.value"
            :source="cycle.source.value"
            :today="todayIso"
            :save="cycle.save"
            @saved="go({ view: 'daily' })"
          />
        </div>
      </div>

      <!-- Summary -->
      <div v-if="tiles || loading" class="tile-grid" :aria-busy="!tiles">
        <template v-if="tiles">
          <StatTile v-for="t in tiles" :key="t.label" v-bind="t" />
        </template>
        <template v-else>
          <StatTile v-for="l in ['Total', 'Average', 'Peak', 'Active']" :key="l" :label="l" loading />
        </template>
      </div>

      <!-- Chart / table -->
      <AppPanel :title="panelTitle" :caption="rangeText" icon="bar_chart" class="energy-panel">
        <template #actions>
          <SegmentedControl
            v-model="mode"
            label="Show as"
            :options="[
              { value: 'chart', icon: 'bar_chart', attrs: { 'aria-label': 'Chart' } },
              { value: 'table', icon: 'table_rows', attrs: { 'aria-label': 'Table' } },
            ]"
          />
        </template>

        <div ref="bodyEl" class="energy-body">
        <ChartSkeleton v-if="loading && !hasData" :bars="view === 'hourly' ? 24 : 16" :height="chartHeight" />

        <EmptyState
          v-else-if="error && !hasData"
          compact
          icon="error"
          tone="negative"
          :title="view === 'hourly' ? `Couldn't load this day's hours` : `Couldn't load energy use`"
          :text="error.kind === 'auth' ? 'LG ThinQ rejected your token. Add a new one in Settings.' : error.message"
        >
          <q-btn v-if="error.kind === 'auth'" unelevated no-caps color="primary" icon="key" label="Update token" to="/settings?tab=lg" />
          <q-btn v-else flat no-caps color="primary" icon="refresh" label="Try again" :loading="loading" @click="retry" />
        </EmptyState>

        <HourlyView v-else-if="view === 'hourly' && hourly.day.value" :day="hourly.day.value" :mode="mode" :height="hourlyHeight" />

        <template v-else-if="view !== 'hourly' && seriesBars.length">
          <UsageTable
            v-if="mode === 'table'"
            :rows="seriesRows"
            :aria-label="`Energy by ${view === 'monthly' ? 'month' : 'day'}, ${rangeText}`"
            :max-height="seriesHeight"
            :selectable="canOpenDay"
            select-label="Show this day by hour"
            @select="(r) => openDay(r.key)"
          />
          <BarChart
            v-else
            :bars="seriesBars"
            unit="kWh"
            :height="seriesHeight"
            :clickable="canOpenDay"
            :aria-label="`Energy by ${view === 'monthly' ? 'month' : 'day'}, ${rangeText}`"
            @select="(b) => openDay(b.key)"
          >
            <template #tooltip="{ bar }">
              <div class="bc-tt-title">{{ bar.meta.title }}</div>
              <div class="bc-tt-value">{{ fmtNumber(bar.value, 2) }} kWh</div>
              <div v-if="canOpenDay" class="bc-tt-sub">Click to see its hours</div>
            </template>
          </BarChart>
          <p v-if="canOpenDay" class="energy-hint">
            <q-icon name="touch_app" size="16px" />Select a day to see it hour by hour.
          </p>
        </template>

        <EmptyState
          v-else
          compact
          icon="monitoring"
          title="No energy data for this period"
          text="LG has nothing for these dates yet. Try another range."
        />
        </div>
      </AppPanel>
    </div>

    <BillCalculatorModal
      v-if="stats"
      v-model="showBill"
      :energy-stats="stats"
      :display-date-range="storedRange"
      :period-label="rangeText"
    />
  </q-page>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useDeviceStore } from 'src/stores/deviceStore'
import { useHourlyEnergy } from 'src/composables/useHourlyEnergy'
import { useEnergyUsage } from 'src/composables/useEnergyUsage'
import { usePageRefresh } from 'src/composables/usePageRefresh'
import { useStoredRef } from 'src/composables/useStoredRef'
import {
  MAX_DAILY_DAYS,
  MAX_MONTHS,
  addDays,
  billStats,
  daysBetween,
  hourlyNotice,
  isAirconType,
  isoDay,
  isoMonth,
  monthsBetween,
  parseKey,
  shiftDayRange,
  shiftMonthRange,
  startOfDay,
  startOfMonth,
  ym,
  ymd,
} from 'src/lib/energy'
import { fmtDate, fmtHourRange, fmtMonth, fmtNumber } from 'src/lib/format'
import PageHeader from 'src/components/ui/PageHeader.vue'
import AppPanel from 'src/components/ui/AppPanel.vue'
import StatTile from 'src/components/ui/StatTile.vue'
import EmptyState from 'src/components/ui/EmptyState.vue'
import SegmentedControl from 'src/components/ui/SegmentedControl.vue'
import BarChart from 'src/components/charts/BarChart.vue'
import HourlyView from 'src/components/energy/HourlyView.vue'
import UsageTable from 'src/components/energy/UsageTable.vue'
import ChartSkeleton from 'src/components/energy/ChartSkeleton.vue'
import RangeField from 'src/components/energy/RangeField.vue'
import RangeCalendar from 'src/components/energy/RangeCalendar.vue'
import CycleSetting from 'src/components/energy/CycleSetting.vue'
import { useBills } from 'src/composables/useBills'
import { useReadingDay } from 'src/composables/useReadingDay'
import { cycleEndingIn, defaultBillRange, stepCycle } from 'src/lib/cycle'
import MonthRangePicker from 'src/components/MonthRangePicker.vue'
import BillCalculatorModal from 'src/components/BillCalculatorModal.vue'

/**
 * Energy over time: one day by hour (air conditioners), days, or months.
 * The view and dates live in the URL (?view=daily&from=…&to=…), so a day
 * opened from the daily chart can be left with the Back button.
 */
const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const deviceStore = useDeviceStore()

const isAircon = computed(() => isAirconType(deviceStore.selectedDevice?.type))
const today = startOfDay(new Date())
const todayIso = isoDay(today)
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
// Days already covered by a saved daily bill ("YYYY/MM/DD – YYYY/MM/DD").
const { bills, loaded: billsLoaded, error: billsError } = useBills()
const billedRanges = computed(() =>
  bills.value
    .map((b) => /^(\d{4})\/(\d{2})\/(\d{2})\s*[–-]\s*(\d{4})\/(\d{2})\/(\d{2})$/.exec(b.dateRange || ''))
    .filter(Boolean)
    .map((m) => ({ from: `${m[1]}-${m[2]}-${m[3]}`, to: `${m[4]}-${m[5]}-${m[6]}` })),
)
const newestBillEnd = computed(() => billedRanges.value.reduce((a, r) => (!a || r.to > a ? r.to : a), null))
// Billing cycle: the day the meter is read (saved, or from the newest bill).
const cycle = useReadingDay(newestBillEnd)

const queryDays = computed(() => {
  const a = parseKey(route.query.from)
  const b = parseKey(route.query.to)
  const ok = a && b && a <= b && b <= today && daysBetween(a, b) <= MAX_DAILY_DAYS
  return ok ? { from: isoDay(a), to: isoDay(b) } : null
})
// With no dates in the URL, the daily view selects the next bill to enter
// (see defaultBillRange), once the bills and the billing cycle are known.
const waitingForDefault = computed(
  () => !queryDays.value && !(cycle.loaded.value && (billsLoaded.value || billsError.value)),
)
const days = computed(
  () =>
    queryDays.value ||
    defaultBillRange({
      newestBillEnd: newestBillEnd.value,
      today: todayIso,
      readingDay: cycle.readingDay.value,
      maxDays: MAX_DAILY_DAYS,
    }),
)
const months = computed(() => {
  const a = parseKey(route.query.from)
  const b = parseKey(route.query.to)
  const ok = a && b && a <= b && b <= thisMonth && monthsBetween(a, b) <= MAX_MONTHS
  return ok
    ? { from: isoMonth(a), to: isoMonth(b) }
    : { from: isoMonth(new Date(today.getFullYear(), 0, 1)), to: isoMonth(thisMonth) }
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

const viewOptions = computed(() => [
  ...(isAircon.value ? [{ value: 'hourly', label: 'Hourly' }] : []),
  { value: 'daily', label: 'Daily' },
  { value: 'monthly', label: 'Monthly' },
])
const mode = useStoredRef('aircon-energy-mode', 'chart', ['chart', 'table'])

// ---- Date pickers ----
// Two months side by side, one on phones (as in Solar Monitor's billing calendar).
const phone = computed(() => $q.screen.lt.sm)
const calendarMonths = computed(() => (phone.value ? 1 : 2))

function stepDay(dir) {
  const next = addDays(parseKey(day.value), dir)
  if (next <= today) dayModel.value = isoDay(next)
}
function stepDays(dir) {
  // With a billing cycle, the arrows step one cycle.
  const rd = cycle.readingDay.value
  if (rd != null) {
    const c = stepCycle(days.value.from, dir, rd, todayIso)
    if (c) go({ view: 'daily', ...c })
    return
  }
  const next = shiftDayRange({ from: parseKey(days.value.from), to: parseKey(days.value.to) }, dir, today)
  if (next) go({ view: 'daily', from: isoDay(next.from), to: isoDay(next.to) })
}
function stepMonths(dir) {
  const next = shiftMonthRange({ from: parseKey(months.value.from), to: parseKey(months.value.to) }, dir, thisMonth)
  if (next) go({ view: 'monthly', from: isoMonth(next.from), to: isoMonth(next.to) })
}

// With a billing cycle, paging the calendar selects the cycle whose reading
// falls in the last month shown (e.g. Nov–Dec → Nov 27 – Dec 26).
function onCalendarPage(month) {
  const rd = cycle.readingDay.value
  if (rd == null) return
  const [y, m] = month.split('-').map(Number)
  const c = cycleEndingIn(y, m, rd)
  const to = c.to > todayIso ? todayIso : c.to
  if (c.from <= to) go({ view: 'daily', from: c.from, to })
}

const monthsPicker = computed(() => ({ from: parseKey(months.value.from), to: parseKey(months.value.to) }))
function onMonthsPicked(v) {
  if (!v?.from || !v?.to) return
  let to = v.to > thisMonth ? thisMonth : v.to
  if (monthsBetween(v.from, to) > MAX_MONTHS) {
    to = new Date(v.from.getFullYear(), v.from.getMonth() + MAX_MONTHS - 1, 1)
    $q.notify({ type: 'info', message: `Showing the first ${MAX_MONTHS} months.` })
  }
  go({ view: 'monthly', from: isoMonth(v.from), to: isoMonth(to) })
}

// ---- Data ----
const hourly = useHourlyEnergy(() => (view.value === 'hourly' ? day.value : null))
const usageParams = computed(() => {
  if (view.value === 'daily') {
    if (waitingForDefault.value) return null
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

const loading = computed(() =>
  view.value === 'hourly' ? hourly.loading.value : usage.loading.value || (view.value === 'daily' && waitingForDefault.value),
)
const error = computed(() => (view.value === 'hourly' ? hourly.error.value : usage.error.value))
const hasData = computed(() => (view.value === 'hourly' ? !!hourly.day.value : !!usage.points.value?.length))
const retry = () => (view.value === 'hourly' ? hourly.refresh() : usage.refresh())

// ---- Summary tiles ----
const kwh = (wh) => fmtNumber(wh / 1000, 2)
const rangeText = computed(() => {
  if (view.value === 'hourly') return fmtDate(day.value)
  const r = view.value === 'daily' ? days.value : months.value
  const f = view.value === 'daily' ? fmtDate : fmtMonth
  return r.from === r.to ? f(r.from) : `${f(r.from)} – ${f(r.to)}`
})
// "15 days" / "12 months": the range length (the dates are in the picker).
const spanText = computed(() => {
  const monthly = view.value === 'monthly'
  const r = monthly ? months.value : days.value
  const n = (monthly ? monthsBetween : daysBetween)(parseKey(r.from), parseKey(r.to))
  return `${n} ${monthly ? 'month' : 'day'}${n === 1 ? '' : 's'}`
})
const panelTitle = computed(() => ({ hourly: 'By hour', daily: 'By day', monthly: 'By month' })[view.value])

const tiles = computed(() => {
  if (view.value === 'hourly') {
    const s = hourly.summary.value
    if (!s) return null
    const run = s.runSec
      ? `AC ran ${Math.floor(s.runSec / 3600)} h ${Math.round((s.runSec % 3600) / 60)} min`
      : `of ${s.reported} hours with data`
    return [
      { label: 'Total', value: kwh(s.totalWh), unit: 'kWh', icon: 'functions', tone: 'energy', caption: fmtDate(day.value) },
      { label: 'Avg / active hour', value: kwh(s.avgWh), unit: 'kWh', icon: 'bolt', tone: 'brand', caption: 'Hours with use only' },
      { label: 'Peak hour', value: s.peak ? kwh(s.peak.wh) : '—', unit: s.peak ? 'kWh' : '', icon: 'local_fire_department', tone: 'peak', caption: s.peak ? fmtHourRange(s.peak.hour) : 'No use' },
      { label: 'Hours active', value: String(s.active), icon: 'schedule', tone: 'cost', caption: run },
    ]
  }
  const s = usage.summary.value
  if (!s) return null
  const monthly = view.value === 'monthly'
  const fmtKey = (p) => (monthly ? fmtMonth(p.date) : fmtDate(p.date))
  return [
    { label: 'Total', value: kwh(s.totalWh), unit: 'kWh', icon: 'functions', tone: 'energy', caption: spanText.value },
    { label: monthly ? 'Avg / active month' : 'Avg / active day', value: kwh(s.avgWh), unit: 'kWh', icon: 'bolt', tone: 'brand', caption: monthly ? 'Months with use only' : 'Days with use only' },
    { label: monthly ? 'Peak month' : 'Peak day', value: s.peak ? kwh(s.peak.wh) : '—', unit: s.peak ? 'kWh' : '', icon: 'local_fire_department', tone: 'peak', caption: s.peak ? fmtKey(s.peak) : 'No use' },
    { label: monthly ? 'Months active' : 'Days active', value: String(s.active), icon: 'event_available', tone: 'cost', caption: `of ${s.count} ${monthly ? 'months' : 'days'} reported` },
  ]
})

// ---- Daily / monthly chart ----
const canOpenDay = computed(() => view.value === 'daily' && isAircon.value)
const seriesBars = computed(() =>
  (usage.points.value || []).map((p) => {
    const monthly = view.value === 'monthly'
    const title = monthly
      ? fmtMonth(p.date)
      : p.date.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })
    return {
      key: p.key,
      label: monthly ? p.date.toLocaleDateString('en-PH', { month: 'short' }) : String(p.date.getDate()),
      value: p.wh / 1000,
      ariaLabel: `${title}: ${kwh(p.wh)} kWh`,
      meta: { title },
    }
  }),
)
const seriesRows = computed(() => seriesBars.value.map((b) => ({ key: b.key, label: b.meta.title, value: b.value })))

function openDay(key) {
  if (canOpenDay.value) go({ view: 'hourly', date: isoDay(parseKey(String(key))) }, true)
}

// ---- Fit the page to the window ----
// Tablet / desktop: the page is exactly the window height and the chart or
// table takes what is left, so only a long table scrolls. Phones scroll the page.
const fill = computed(() => $q.screen.gt.xs && $q.screen.height >= 560)
const pageStyle = (offset, height) => (fill.value ? { height: `${height - offset}px` } : { minHeight: `${height - offset}px` })

const bodyEl = ref(null)
const bodyHeight = ref(0)
let observer = null
watch(bodyEl, (el) => {
  observer?.disconnect()
  if (!el) return
  observer = new ResizeObserver(([entry]) => (bodyHeight.value = Math.round(entry.contentRect.height)))
  observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())

const MIN_CHART = 180
const fitted = (reserve) => (fill.value && bodyHeight.value ? Math.max(MIN_CHART, bodyHeight.value - reserve) : 280)
const chartHeight = computed(() => fitted(0))
// Room for the select-a-day hint under the daily chart.
const seriesHeight = computed(() => fitted(canOpenDay.value ? 32 : 0))
// Room for the legend (and a notice, when the day isn't live LG data).
const hourlyHeight = computed(() => fitted(hourlyNotice(hourly.day.value) ? 100 : 36))

// ---- Bill calculator (daily / monthly ranges) ----
const showBill = ref(false)
const stats = computed(() => (view.value === 'hourly' ? null : billStats(usage.summary.value)))
// Saved bills keep the "YYYY/MM/DD – YYYY/MM/DD" / "YYYY/MM – YYYY/MM" text.
const storedRange = computed(() => {
  const r = view.value === 'daily' ? days.value : months.value
  return `${r.from.replace(/-/g, '/')} – ${r.to.replace(/-/g, '/')}`
})
</script>

<style scoped>
.energy-page--fill {
  padding-bottom: 24px;
}
.energy-page--fill .energy-stack {
  height: 100%;
}
.energy-page--fill .energy-panel {
  flex: 1;
  min-height: 0;
}
.energy-page--fill .energy-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.energy-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.energy-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.energy-cycle {
  margin-left: auto;
}
.energy-cycle:has(.cycle-edit) {
  flex-basis: 100%;
  margin-left: 0;
}
@media (max-width: 599px) {
  .energy-head {
    flex-wrap: nowrap;
    align-items: center;
    margin-bottom: 4px;
  }
  .energy-controls {
    gap: 10px;
  }
  .energy-seg,
  .energy-controls > .range-field {
    width: 100%;
  }
  .energy-seg :deep(.q-btn) {
    flex: 1;
  }
  .energy-cycle {
    flex-basis: 100%;
    margin-left: 0;
  }
}
.energy-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 12.5px;
  color: var(--app-muted);
}
</style>
