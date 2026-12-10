<template>
  <q-page class="app-container">
    <div v-if="device" class="dash fade-up">
      <!-- Now -->
      <StatusHero
        class="dash-hero"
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
        icon="calendar_month"
        tone="energy"
        :loading="month.loading.value && !ms"
        :value="ms ? kwh(ms.totalWh) : ''"
        unit="kWh"
        :caption="monthCaption"
      >
        <p v-if="ms && rate" class="dash-cost">≈ {{ fmtPeso((ms.totalWh / 1000) * rate) }} so far</p>
      </ShortcutTile>

      <!-- Today -->
      <h2 class="sr-only">Today</h2>
      <div class="dash-today tile-grid">
        <StatTile
          label="Today"
          icon="bolt"
          tone="energy"
          compact
          :loading="todayLoading"
          :value="todayWh == null ? '—' : kwh(todayWh)"
          :unit="todayWh == null ? '' : 'kWh'"
        >
          <template #caption>
            {{ todayWh == null ? 'No data yet' : 'Used so far today' }}
            <SparkBars v-if="sparkValues.length > 1" :values="sparkValues" />
          </template>
        </StatTile>
        <StatTile
          label="Cost today"
          icon="payments"
          tone="cost"
          compact
          :loading="todayLoading || (lastBill.loading.value && !lastBill.bill.value)"
          :value="todayWh != null && rate ? fmtPeso((todayWh / 1000) * rate) : '—'"
          :caption="rate ? `Estimate at ${fmtPeso(rate)}/kWh (last bill)` : 'Save a bill to estimate costs'"
        />
        <StatTile
          label="Hours running"
          icon="schedule"
          tone="brand"
          compact
          :loading="isAircon && hourly.loading.value && !s"
          :value="s ? String(s.active) : '—'"
          :caption="isAircon ? runText || 'No hourly data' : 'Hourly data is for aircons'"
        />
        <StatTile
          label="Peak hour"
          icon="local_fire_department"
          tone="peak"
          compact
          :loading="isAircon && hourly.loading.value && !s"
          :value="s?.peak ? kwh(s.peak.wh) : '—'"
          :unit="s?.peak ? 'kWh' : ''"
          :caption="s?.peak ? fmtHourRange(s.peak.hour) : isAircon ? 'No use yet today' : 'Hourly data is for aircons'"
        />
      </div>

      <!-- Today by hour -->
      <AppPanel
        class="dash-hours"
        padding="sm"
        title="Today by hour"
        :caption="hourly.day.value?.source === 'lg' ? 'Live from LG ThinQ' : 'kWh used in each hour'"
        icon="bar_chart"
      >
        <template v-if="hourly.day.value" #actions>
          <SegmentedControl
            v-model="mode"
            label="Show as"
            :options="[
              { value: 'chart', icon: 'bar_chart', attrs: { 'aria-label': 'Chart' } },
              { value: 'table', icon: 'table_rows', attrs: { 'aria-label': 'Table' } },
            ]"
          />
        </template>

        <EmptyState
          v-if="!isAircon"
          compact
          icon="bar_chart"
          title="Hourly data is for air conditioners"
          text="See this device's daily and monthly use in Energy."
        >
          <q-btn outline no-caps color="primary" label="Open Energy" to="/energy" />
        </EmptyState>
        <ChartSkeleton v-else-if="hourly.loading.value && !hourly.day.value" :bars="24" :height="200" />
        <EmptyState
          v-else-if="hourly.error.value"
          compact
          icon="error"
          tone="negative"
          title="Couldn't load today's hours"
          :text="hourly.error.value.message"
        >
          <q-btn flat no-caps color="primary" icon="refresh" label="Try again" @click="hourly.refresh" />
        </EmptyState>
        <HourlyView v-else-if="hourly.day.value" :day="hourly.day.value" :mode="mode" :height="200" />

        <div v-if="hourly.day.value" class="dash-more">
          <q-btn
            flat
            no-caps
            dense
            color="primary"
            icon-right="arrow_forward"
            label="Open in Energy"
            :to="{ path: '/energy', query: { view: 'hourly', date: todayIso } }"
          />
        </div>
      </AppPanel>

      <!-- Shortcuts -->
      <div class="dash-shortcuts">
        <ShortcutTile
          to="/billing"
          label="Last bill"
          icon="receipt_long"
          tone="cost"
          :loading="lastBill.loading.value && !lastBill.bill.value"
          :value="lastBill.bill.value ? fmtPeso(Number(lastBill.bill.value.calculatedBill)) : ''"
          :caption="lastBillCaption"
        />
        <ShortcutTile
          to="/insights"
          label="AI Insights"
          icon="auto_awesome"
          tone="ai"
          caption="Ask why use went up, or how to cut your bill."
        />
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useDeviceStore } from 'src/stores/deviceStore'
import { useDeviceStatus } from 'src/composables/useDeviceStatus'
import { useHourlyEnergy } from 'src/composables/useHourlyEnergy'
import { useEnergyUsage } from 'src/composables/useEnergyUsage'
import { useLastBill } from 'src/composables/useLastBill'
import { usePageRefresh } from 'src/composables/usePageRefresh'
import { useStoredRef } from 'src/composables/useStoredRef'
import { isAirconType, isoDay, startOfMonth, ymd } from 'src/lib/energy'
import { fmtDateRange, fmtHourRange, fmtNumber, fmtPeso } from 'src/lib/format'
import StatusHero from 'src/components/dashboard/StatusHero.vue'
import ShortcutTile from 'src/components/dashboard/ShortcutTile.vue'
import HourlyView from 'src/components/energy/HourlyView.vue'
import ChartSkeleton from 'src/components/energy/ChartSkeleton.vue'
import SparkBars from 'src/components/charts/SparkBars.vue'
import AppPanel from 'src/components/ui/AppPanel.vue'
import StatTile from 'src/components/ui/StatTile.vue'
import EmptyState from 'src/components/ui/EmptyState.vue'
import SegmentedControl from 'src/components/ui/SegmentedControl.vue'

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
  return hrs.filter((h) => h.hour <= nowHour).map((h) => h.energyWh || 0)
})

const s = computed(() => hourly.summary.value)
const runText = computed(() => {
  const sec = s.value?.runSec
  if (!sec) return s.value ? 'Hours with any use' : ''
  return `AC ran ${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min`
})

// ---- This month so far ----
const ms = computed(() => month.summary.value)
const monthCaption = computed(() => {
  if (month.error.value && !ms.value) return `Couldn't load: ${month.error.value.message}`
  if (!ms.value) return ''
  const n = ms.value.active
  return `${n} active ${n === 1 ? 'day' : 'days'} · avg ${kwh(ms.value.avgWh)} kWh/day`
})

// ---- Last bill ----
const lastBillCaption = computed(() => {
  const b = lastBill.bill.value
  if (b) return `AC share · ${fmtDateRange(b.dateRange)}`
  if (lastBill.error.value) return "Couldn't load bills"
  return 'No bills saved yet. Calculate one from Energy.'
})

// ---- Today by hour ----
const mode = useStoredRef('aircon-energy-mode', 'chart', ['chart', 'table'])
</script>

<style scoped>
.dash {
  display: grid;
  gap: 12px;
}
@media (min-width: 600px) {
  .dash {
    gap: 16px;
  }
}
@media (min-width: 1024px) {
  .dash {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .dash-hero,
  .dash-hours {
    grid-column: span 2;
  }
  .dash-today {
    grid-column: 1 / -1;
  }
}
.dash > * {
  min-width: 0;
}
.dash-cost {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--tone-cost);
}
.dash-more {
  display: flex;
  justify-content: flex-end;
  margin-top: -8px;
}
.dash-shortcuts {
  display: grid;
  gap: 12px;
  align-content: start;
}
@media (min-width: 600px) and (max-width: 1023px) {
  .dash-shortcuts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
}
/* Desktop: the two shortcut cards share the height of "Today by hour" beside them. */
@media (min-width: 1024px) {
  .dash-shortcuts {
    gap: 16px;
    grid-template-rows: 1fr 1fr;
    align-content: stretch;
  }
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
