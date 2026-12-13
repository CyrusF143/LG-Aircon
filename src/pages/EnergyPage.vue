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
      <div v-if="tiles || loading" class="tile-grid" :class="{ 'tile-grid--six': tiles?.length === 6 }" :aria-busy="!tiles">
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

        <HourlyView
          v-else-if="view === 'hourly' && hourly.day.value"
          :day="hourly.day.value"
          :mode="mode"
          :height="hourlyHeight"
          @split="hourSplit = $event"
        />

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
              <div v-if="bar.split" class="bc-tt-split">
                <span><i class="dot dot--grid" />Grid {{ fmtNumber(bar.split.gridKwh, 2) }}</span>
                <span><i class="dot dot--sun" />Solar {{ fmtNumber(bar.split.solarKwh, 2) }}</span>
              </div>
              <div v-if="canOpenDay" class="bc-tt-sub">Click to see its hours</div>
            </template>
          </BarChart>
          <div v-if="canOpenDay || seriesSplitTotals || solarChecking" class="energy-foot">
            <div v-if="seriesSplitTotals" class="energy-legend" aria-label="Legend">
              <span><i class="swatch swatch--grid" />From grid <b>{{ fmtNumber(seriesSplitTotals.grid, 2) }} kWh</b></span>
              <span><i class="swatch swatch--sun" />From solar &amp; battery <b>{{ fmtNumber(seriesSplitTotals.solar, 2) }} kWh</b></span>
              <span v-if="seriesSplitTotals.unsplit"><i class="swatch swatch--plain" />No solar data (counted as grid)</span>
            </div>
            <span v-if="solarChecking" class="energy-hint"><q-spinner size="14px" />{{ solarChecking }}</span>
            <p v-if="canOpenDay" class="energy-hint">
              <q-icon name="touch_app" size="16px" />Select a day to see it hour by hour.
            </p>
          </div>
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
      :range="view === 'daily' ? days : null"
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
import { useRequest } from 'src/composables/useRequest'
import { solarBillingApi } from 'src/services/acEnergyApi'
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

// ---- Grid vs solar per day (daily view) ----
// The server splits each day's AC energy hour by hour against the house's
// grid share (same as the bill calculator); that share is applied to LG's
// daily total shown here. Days without hourly AC data stay single-colour.
const GRID_COLOR = '#db2777'
const SUN_COLOR = '#f59e0b'
const daySplit = useRequest((r) => solarBillingApi.acSolar(r.from, r.to))
const daySplitKey = computed(() =>
  view.value === 'daily' && !waitingForDefault.value ? `${days.value.from}|${days.value.to}` : null,
)
watch(daySplitKey, (k) => k && daySplit.run({ ...days.value }), { immediate: true })
const splitByDate = computed(() => {
  const d = daySplit.data.value
  if (!d || view.value !== 'daily' || d.from !== days.value.from || d.to !== days.value.to) return null
  return new Map(d.days.map((x) => [x.date, x]))
})
function daySplitOf(p) {
  const s = splitByDate.value?.get(isoDay(p.date))
  if (!s || !(s.acKwh > 0) || s.method === 'no-solar' || !(p.wh > 0)) return null
  const share = Math.min(1, Math.max(0, s.acGridKwh / s.acKwh))
  const kwhTotal = p.wh / 1000
  return { gridKwh: kwhTotal * share, solarKwh: kwhTotal * (1 - share) }
}
// Monthly: the server splits each month's saved AC hours (the first time it
// fetches a year of solar days in a few rounds: `pending` = ask again), and
// that month's grid share is applied to LG's monthly total.
const monthSplit = useRequest((r) => solarBillingApi.acSolarMonthly(r.from, r.to))
const monthSplitKey = computed(() => (view.value === 'monthly' ? `${months.value.from}|${months.value.to}` : null))
let monthPoll = null
function loadMonthSplit(tries = 0) {
  clearTimeout(monthPoll)
  const key = monthSplitKey.value
  if (!key) return Promise.resolve()
  return monthSplit.run({ ...months.value }).then((d) => {
    if (d?.pending > 0 && tries < 20 && monthSplitKey.value === key) monthPoll = setTimeout(() => loadMonthSplit(tries + 1), 500)
  })
}
watch(monthSplitKey, () => loadMonthSplit(), { immediate: true })
onBeforeUnmount(() => clearTimeout(monthPoll))
const splitByMonth = computed(() => {
  const d = monthSplit.data.value
  if (!d || view.value !== 'monthly' || d.from !== months.value.from || d.to !== months.value.to) return null
  return new Map(d.months.map((m) => [m.month, m]))
})
function monthSplitOf(p) {
  const s = splitByMonth.value?.get(isoMonth(p.date))
  if (!s || !(s.acKwh > 0) || !(p.wh > 0)) return null
  const share = Math.min(1, Math.max(0, s.acGridKwh / s.acKwh))
  const kwhTotal = p.wh / 1000
  return { gridKwh: kwhTotal * share, solarKwh: kwhTotal * (1 - share) }
}
const seriesSplitOf = (p) => (view.value === 'monthly' ? monthSplitOf(p) : daySplitOf(p))
const solarChecking = computed(() => {
  if (view.value === 'daily') return daySplit.loading.value && !splitByDate.value ? 'Checking solar…' : ''
  if (view.value !== 'monthly') return ''
  const left = splitByMonth.value ? monthSplit.data.value.pending : 0
  if (left > 0) return `Checking solar… ${left} day${left === 1 ? '' : 's'} left`
  return monthSplit.loading.value && !splitByMonth.value ? 'Checking solar…' : ''
})

// Grid / solar kWh over the range shown (null until there is a split).
// Use that can't be split (no solar data that day) counts as grid, like the
// bill, so grid + solar always equals the total.
const seriesSplitTotals = computed(() => {
  if (!(view.value === 'monthly' ? splitByMonth.value : splitByDate.value)) return null
  const t = { grid: 0, solar: 0, unsplit: 0, unsplitKwh: 0 }
  for (const p of usage.points.value || []) {
    if (!(p.wh > 0)) continue
    const s = seriesSplitOf(p)
    if (s) {
      t.grid += s.gridKwh
      t.solar += s.solarKwh
    } else {
      t.grid += p.wh / 1000
      t.unsplitKwh += p.wh / 1000
      t.unsplit++
    }
  }
  return t.grid + t.solar > 0 ? t : null
})

const { markUpdated } = usePageRefresh(() =>
  view.value === 'hourly'
    ? hourly.refresh()
    : Promise.all([usage.refresh(), view.value === 'daily' ? daySplit.run({ ...days.value }) : loadMonthSplit()]),
)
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

const hourSplit = ref(null)
/** "From grid" / "From solar" cards, when the range has a grid / solar split. */
function splitTiles(t) {
  const total = t ? t.grid + t.solar : 0
  if (!(total > 0)) return []
  // 1 decimal near 0 / 100%, so a little solar never reads as "0%".
  const pct = (n) => {
    const p = (n / total) * 100
    return `${p > 0 && (p < 1 || p > 99) && p < 100 ? fmtNumber(p, 1) : Math.round(p)}% of the AC's energy`
  }
  return [
    {
      label: 'From grid',
      value: fmtNumber(t.grid, 2),
      unit: 'kWh',
      icon: 'electrical_services',
      tone: 'grid',
      caption: t.unsplitKwh >= 0.005 ? `${pct(t.grid)} · incl. ${fmtNumber(t.unsplitKwh, 2)} without solar data` : pct(t.grid),
    },
    { label: 'From solar', value: fmtNumber(t.solar, 2), unit: 'kWh', icon: 'solar_power', tone: 'solar', caption: `${pct(t.solar)} · incl. battery` },
  ]
}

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
      ...splitTiles(hourSplit.value),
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
    ...splitTiles(seriesSplitTotals.value),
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
    const split = seriesSplitOf(p)
    return {
      key: p.key,
      label: monthly ? p.date.toLocaleDateString('en-PH', { month: 'short' }) : String(p.date.getDate()),
      value: p.wh / 1000,
      segments: split
        ? [
            { value: split.gridKwh, color: GRID_COLOR },
            { value: split.solarKwh, color: SUN_COLOR },
          ]
        : undefined,
      split,
      ariaLabel: `${title}: ${kwh(p.wh)} kWh${split ? `, ${fmtNumber(split.gridKwh, 2)} from the grid, ${fmtNumber(split.solarKwh, 2)} from solar` : ''}`,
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
.energy-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}
.energy-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  font-size: 12.5px;
  color: var(--app-muted);
}
.energy-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.energy-legend b {
  color: var(--app-ink);
  font-weight: 650;
}
.swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  display: inline-block;
}
.swatch--grid {
  background: #db2777;
}
.swatch--sun {
  background: #f59e0b;
}
.swatch--plain {
  background: var(--tone-energy);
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
.energy-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 12.5px;
  color: var(--app-muted);
}
</style>
