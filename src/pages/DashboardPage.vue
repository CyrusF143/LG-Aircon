<script setup>
import { computed, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useStorage } from '@vueuse/core'
import { BarChart3, CalendarRange, Clock, Coins, Flame, ReceiptText, Sparkles, Table2, Zap } from 'lucide-vue-next'
import { useDeviceStore } from 'src/stores/deviceStore'
import { useDeviceStatus } from 'src/composables/useDeviceStatus'
import { useHourlyEnergy } from 'src/composables/useHourlyEnergy'
import { useEnergyUsage } from 'src/composables/useEnergyUsage'
import { useLastBill } from 'src/composables/useLastBill'
import { usePageRefresh } from 'src/composables/usePageRefresh'
import { isAirconType, isoDay, startOfMonth, ymd } from 'src/lib/energy'
import { fmtDateRange, fmtHourRange, fmtNumber, fmtPeso } from 'src/lib/format'
import { Button, EmptyState, ErrorState, Panel, SegmentedControl, Skeleton, StatTile } from 'src/components/ui'
import SparkBars from 'src/components/charts/SparkBars.vue'
import HourlyView from 'src/components/energy/HourlyView.vue'
import StatusHero from 'src/components/dashboard/StatusHero.vue'
import ShortcutTile from 'src/components/dashboard/ShortcutTile.vue'

/**
 * Home: the aircon right now, today's use and cost, today by hour, and
 * shortcuts to this month, the last bill and AI Insights. Status refreshes
 * every minute while the tab is visible.
 */
const deviceStore = useDeviceStore()
const device = computed(() => deviceStore.selectedDevice)
const isAircon = computed(() => isAirconType(device.value?.type))

const today = new Date()
const todayIso = isoDay(today)

const status = useDeviceStatus()
// Hourly data comes from the LG account connected on our server: air conditioners only.
const hourly = useHourlyEnergy(() => (isAircon.value ? todayIso : null))
const month = useEnergyUsage({ period: 'DAILY', startDate: ymd(startOfMonth(today)), endDate: ymd(today) })
const lastBill = useLastBill()

const { markUpdated } = usePageRefresh(() =>
  Promise.all([status.refresh(), hourly.refresh(), month.refresh(), lastBill.refresh()]),
)
watch(status.updatedAt, (t) => t && markUpdated())

// ---- Today ----
const rate = computed(() => Number(lastBill.bill.value?.ratePerKwh) || null)
/** Today's Wh: from the hours (AC), else LG's daily figure for today. */
const todayWh = computed(() => {
  if (hourly.summary.value) return hourly.summary.value.totalWh
  const p = month.points.value?.find((x) => x.key === ymd(today))
  return p ? p.wh : null
})
const todayLoading = computed(() => todayWh.value == null && (hourly.loading.value || month.loading.value))
const kwh = (wh) => fmtNumber(wh / 1000, 2)

const sparkValues = computed(() => {
  const hrs = hourly.day.value?.hours
  if (!hrs) return []
  const nowHour = new Date().getHours()
  return hrs.filter((h) => h.hour <= nowHour).map((h) => h.energyWh)
})

const s = computed(() => hourly.summary.value)
const runText = computed(() => {
  const sec = s.value?.runSec
  if (!sec) return s.value ? 'Hours with any use' : ''
  return `AC ran ${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min`
})

// ---- This month so far ----
const ms = computed(() => month.summary.value)

// ---- Today by hour ----
const mode = useStorage('aircon-energy-mode', 'chart')
const modeOptions = [
  { value: 'chart', label: 'Chart', icon: BarChart3 },
  { value: 'table', label: 'Table', icon: Table2 },
]
</script>

<template>
  <div v-if="device" class="grid gap-4 sm:gap-5 lg:grid-cols-3">
    <!-- Now -->
    <StatusHero
      class="lg:col-span-2"
      :device="device"
      :state="status.state.value"
      :pill="status.pill.value"
      :loading="status.loading.value"
      :error="status.error.value"
      :updated-at="status.updatedAt.value"
      @retry="status.refresh"
    />

    <!-- This month so far -->
    <ShortcutTile
      to="/energy"
      label="This month so far"
      :icon="CalendarRange"
      tone="energy"
      :loading="month.loading.value && !ms"
      :value="ms ? kwh(ms.totalWh) : ''"
      unit="kWh"
      :caption="
        month.error.value && !ms
          ? `Couldn't load: ${month.error.value.message}`
          : ms
            ? `${ms.active} active ${ms.active === 1 ? 'day' : 'days'} · avg ${kwh(ms.avgWh)} kWh/day`
            : ''
      "
    >
      <p v-if="ms && rate" class="text-sm font-medium text-cost">≈ {{ fmtPeso((ms.totalWh / 1000) * rate) }} so far</p>
    </ShortcutTile>

    <!-- Today -->
    <h2 class="sr-only">Today</h2>
    <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-3 lg:grid-cols-4">
      <StatTile
        label="Today"
        :icon="Zap"
        tone="energy"
        :loading="todayLoading"
        :value="todayWh == null ? '—' : kwh(todayWh)"
        :unit="todayWh == null ? '' : 'kWh'"
        :caption="todayWh == null ? 'No data yet' : 'Used so far today'"
      >
        <SparkBars v-if="sparkValues.length > 1" :values="sparkValues" class="h-8 w-full" />
      </StatTile>
      <StatTile
        label="Cost today"
        :icon="Coins"
        tone="cost"
        :loading="todayLoading || (lastBill.loading.value && !lastBill.bill.value)"
        :value="todayWh != null && rate ? fmtNumber((todayWh / 1000) * rate, 2) : '—'"
        :unit="todayWh != null && rate ? '₱' : ''"
        unit-first
        :caption="rate ? `Estimate at ₱${fmtNumber(rate, 2)}/kWh (last bill)` : 'Save a bill to estimate costs'"
      />
      <StatTile
        label="Hours running"
        :icon="Clock"
        tone="brand"
        :loading="isAircon && hourly.loading.value && !s"
        :value="s ? String(s.active) : '—'"
        :caption="isAircon ? runText || 'No hourly data' : 'Hourly data is for aircons'"
      />
      <StatTile
        label="Peak hour"
        :icon="Flame"
        tone="temp"
        :loading="isAircon && hourly.loading.value && !s"
        :value="s?.peak ? kwh(s.peak.wh) : '—'"
        :unit="s?.peak ? 'kWh' : ''"
        :caption="s?.peak ? fmtHourRange(s.peak.hour) : isAircon ? 'No use yet today' : 'Hourly data is for aircons'"
      />
    </div>

    <!-- Today by hour -->
    <Panel
      class="lg:col-span-2"
      title="Today by hour"
      :description="hourly.day.value?.source === 'lg' ? 'Live from LG ThinQ' : 'kWh used in each hour'"
    >
      <template #actions>
        <SegmentedControl v-if="hourly.day.value" v-model="mode" :options="modeOptions" label="Show as" icon-only size="sm" />
      </template>

      <EmptyState
        v-if="!isAircon"
        :icon="BarChart3"
        title="Hourly data is for air conditioners"
        description="See this device's daily and monthly use in Energy."
      >
        <Button :as="RouterLink" to="/energy" variant="outline">Open Energy</Button>
      </EmptyState>
      <Skeleton v-else-if="hourly.loading.value && !hourly.day.value" class="h-[240px] w-full rounded-xl" />
      <ErrorState
        v-else-if="hourly.error.value"
        :title="`Couldn't load today's hours`"
        :message="hourly.error.value.message"
        :retrying="hourly.loading.value"
        @retry="hourly.refresh"
      />
      <HourlyView v-else-if="hourly.day.value" :day="hourly.day.value" :mode="mode" :height="240" />

      <div v-if="hourly.day.value" class="mt-4 flex justify-end">
        <Button :as="RouterLink" :to="{ path: '/energy', query: { view: 'hourly', date: todayIso } }" variant="link" size="sm">
          Open in Energy
        </Button>
      </div>
    </Panel>

    <!-- Shortcuts -->
    <div class="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-1 lg:content-start">
      <ShortcutTile
        to="/billing"
        label="Last bill"
        :icon="ReceiptText"
        tone="cost"
        :loading="lastBill.loading.value && !lastBill.bill.value"
        :value="lastBill.bill.value ? fmtNumber(Number(lastBill.bill.value.calculatedBill), 2) : ''"
        :unit="lastBill.bill.value ? '₱' : ''"
        unit-first
        :caption="
          lastBill.bill.value
            ? `AC share · ${fmtDateRange(lastBill.bill.value.dateRange)}`
            : lastBill.error.value
              ? `Couldn't load bills`
              : 'No bills saved yet. Calculate one from Energy.'
        "
      />
      <ShortcutTile
        to="/insights"
        label="AI Insights"
        :icon="Sparkles"
        tone="estimate"
        caption="Ask why use went up, or how to cut your bill."
      />
    </div>
  </div>
</template>
