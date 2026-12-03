<template>
  <q-page class="q-pa-md">
    <div class="q-gutter-md">
      <!-- Header with Back Button -->
      <!-- <q-card class="bg-primary text-white">
        <q-toolbar>
          <q-btn flat round dense icon="arrow_back" @click="goBack" />
          <q-toolbar-title>
            <div class="ellipsis">
              <q-icon name="devices" size="sm" class="q-mr-xs" />
              {{ deviceName }}
            </div>
            <div class="text-caption text-blue-2">
              <q-icon name="bolt" size="xs" class="q-mr-xs" />Energy Monitor
            </div>
          </q-toolbar-title>
          <q-btn flat round icon="attach_money" @click="showBillCalculator = true">
            <q-tooltip>Calculate Electricity Bill</q-tooltip>
          </q-btn>
          <q-btn flat round icon="refresh" @click="refreshAll" :loading="loading">
            <q-tooltip>Refresh All Data</q-tooltip>
          </q-btn>
        </q-toolbar>
      </q-card> -->


      <q-card class="bg-primary text-white sticky-header">
        <q-card-section>
          <div class="row items-center no-wrap">
            <q-btn flat dense round icon="arrow_back" @click="goBack" class="q-mr-sm" />
            <div class="ellipsis">
              <div class="text-subtitle1 text-weight-bold ellipsis">
                <q-icon name="devices" size="xs" class="q-mr-xs" />
                {{ deviceName }}
              </div>
              <div class="text-caption">{{ deviceType }}</div>
            </div>
            <q-space />

            <!-- NEW: AI Insights Button -->
            <q-btn flat round dense icon="psychology" @click="goToAIInsights" class="pulse-button">
              <q-tooltip>AI-Powered Insights</q-tooltip>
              <q-badge color="purple" floating>AI</q-badge>
            </q-btn>

            <q-btn flat round dense icon="history" @click="router.push({ name: 'bill-history' })">
              <q-tooltip>Bill History</q-tooltip>
            </q-btn>
            <q-btn flat round dense icon="attach_money" @click="showBillCalculator = true">
              <q-tooltip>Calculate Electricity Bill</q-tooltip>
            </q-btn>
            <q-btn flat round dense icon="refresh" @click="refreshAll" :loading="loading">
              <q-tooltip>Refresh All Data</q-tooltip>
            </q-btn>
            <ProfileMenu />
          </div>
        </q-card-section>
      </q-card>

      <!-- Electricity Bill Calculator Modal -->
      <BillCalculatorModal v-model="showBillCalculator" :energy-stats="energyStats"
        :display-date-range="displayDateRange" />

      <!-- Device Status Cards -->
      <div class="row q-col-gutter-sm q-mb-md" v-if="deviceStatus">
        <div class="col-12 col-sm-6 col-md-3">
          <q-card class="stat-card-modern stat-card">
            <q-card-section class="q-pa-sm">
              <div class="text-caption text-grey-7 q-mb-xs">Current Temperature</div>
              <div class="row items-center no-wrap">
                <div class="col">
                  <div class="text-h5 text-primary text-weight-bold">
                    {{ deviceStatus.temperature?.currentTemperature || '--' }}°{{ deviceStatus.temperature?.unit || 'C'
                    }}
                  </div>
                  <div class="text-caption text-grey-6">Target: {{ deviceStatus.temperature?.targetTemperature || '--'
                    }}°</div>
                </div>
                <div class="col-auto"><q-icon name="thermostat" size="32px" color="primary" style="opacity: 0.3" />
                </div>
              </div>
            </q-card-section>
          </q-card>
        </div>
        <div class="col-12 col-sm-6 col-md-3">
          <q-card class="stat-card-modern stat-card">
            <q-card-section class="q-pa-sm">
              <div class="text-caption text-grey-7 q-mb-xs">Operation Mode</div>
              <div class="row items-center no-wrap">
                <div class="col">
                  <div class="text-h5 text-positive text-weight-bold">{{ deviceStatus.airConJobMode?.currentJobMode ||
                    'OFF' }}</div>
                  <div class="text-caption text-grey-6">{{ deviceStatus.runState?.currentState || 'STANDBY' }}</div>
                </div>
                <div class="col-auto"><q-icon name="ac_unit" size="32px" color="positive" style="opacity: 0.3" /></div>
              </div>
            </q-card-section>
          </q-card>
        </div>
        <div class="col-12 col-sm-6 col-md-3">
          <q-card class="stat-card-modern stat-card">
            <q-card-section class="q-pa-sm">
              <div class="text-caption text-grey-7 q-mb-xs">Fan Speed</div>
              <div class="row items-center no-wrap">
                <div class="col">
                  <div class="text-h5 text-info text-weight-bold">{{ deviceStatus.airFlow?.windStrength || 'AUTO' }}
                  </div>
                  <div class="text-caption text-grey-6">Step: {{ deviceStatus.airFlow?.windStep || '0' }}</div>
                </div>
                <div class="col-auto"><q-icon name="air" size="32px" color="info" style="opacity: 0.3" /></div>
              </div>
            </q-card-section>
          </q-card>
        </div>
        <div class="col-12 col-sm-6 col-md-3">
          <q-card class="stat-card-modern stat-card">
            <q-card-section class="q-pa-sm">
              <div class="text-caption text-grey-7 q-mb-xs">Power Status</div>
              <div class="row items-center no-wrap">
                <div class="col">
                  <div class="text-h6 text-weight-bold"
                    :class="deviceStatus.operation?.airConOperationMode === 'POWER_ON' ? 'text-positive' : 'text-grey'">
                    {{ deviceStatus.operation?.airConOperationMode?.replace('_', ' ') || 'UNKNOWN' }}
                  </div>
                  <div class="text-caption text-grey-6">Display: {{ deviceStatus.display?.light ? 'ON' : 'OFF' }}</div>
                </div>
                <div class="col-auto">
                  <q-icon name="power_settings_new" size="32px"
                    :color="deviceStatus.operation?.airConOperationMode === 'POWER_ON' ? 'positive' : 'grey'"
                    style="opacity: 0.3" />
                </div>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>

      <!-- Loading State -->
      <div v-if="!deviceStatus" class="row q-col-gutter-sm q-mb-md">
        <div class="col-3" v-for="i in 4" :key="i">
          <q-card flat bordered>
            <q-card-section class="q-pa-sm">
              <q-skeleton type="text" width="60%" />
              <q-skeleton type="text" class="text-h5" width="80%" />
              <q-skeleton type="text" width="50%" />
            </q-card-section>
          </q-card>
        </div>
      </div>

      <!-- Energy Data Section -->
      <div class="energy-section">

        <!-- Section header + stat chips -->
        <div class="energy-header">
          <div class="energy-header-left">
            <div class="energy-header-icon">
              <q-icon name="bolt" size="22px" color="white" />
            </div>
            <div>
              <div class="energy-title">Energy Consumption</div>
              <div class="energy-subtitle">Monitor your AC power usage</div>
            </div>
          </div>

          <!-- Stat chips -->
          <div class="energy-stats" v-if="energyStats">
            <div class="energy-stat-chip">
              <div class="energy-stat-value" style="color:#7dd3fc">{{ energyStats.total }}</div>
              <div class="energy-stat-label">Total kWh</div>
            </div>
            <div class="energy-stat-divider" />
            <div class="energy-stat-chip">
              <div class="energy-stat-value" style="color:#86efac">{{ energyStats.average }}</div>
              <div class="energy-stat-label">{{ energyStats.avgLabel || 'Avg / day' }}</div>
            </div>
            <div class="energy-stat-divider" />
            <div class="energy-stat-chip">
              <div class="energy-stat-value" style="color:#d8b4fe">{{ energyStats.daysActive }}</div>
              <div class="energy-stat-label">{{ energyStats.activeLabel || 'Days Active' }}</div>
            </div>
            <div class="energy-stat-divider" />
            <div class="energy-stat-chip">
              <div class="energy-stat-value" style="color:#fca5a5">{{ energyStats.maxDayKwh }}</div>
              <div class="energy-stat-label">{{ energyStats.peakLabel || 'Peak kWh' }}</div>
            </div>
          </div>
        </div>

        <!-- Body: calendar + chart/list -->
        <div class="energy-body">

          <!-- Left: Date Range Picker -->
          <div class="energy-calendar-panel">
            <div class="energy-panel-label">
              <q-icon name="date_range" size="15px" class="q-mr-xs text-primary" />
              Select Date Range
            </div>
            <div ref="calendarWrapRef">
              <q-select v-model="periodType" :options="periodOptions" outlined dense emit-value map-options
                behavior="menu" :style="{ width: calendarWidth }" class="q-mb-sm"
                @update:model-value="onPeriodTypeChange">
                <template v-slot:prepend><q-icon name="event" /></template>
              </q-select>
              <q-date v-if="periodType === 'DAILY'" v-model="dateRangeModel" range minimal
                @update:model-value="onDateRangeChange" />
              <MonthRangePicker v-else-if="periodType === 'MONTHLY'" v-model="monthRangeModel"
                @update:model-value="onMonthRangeChange" />
              <q-date v-else-if="periodType === 'HOURLY'" v-model="hourlyDate" minimal :options="notFuture"
                @update:model-value="onHourlyDateChange" />
            </div>
          </div>

          <!-- Right: Chart / List -->
          <div class="energy-chart-panel">

            <!-- Hourly (one day, 24 hours) -->
            <div v-if="periodType === 'HOURLY'">
              <div class="energy-chart-toolbar">
                <div class="energy-usage-label">
                  <q-icon name="schedule" size="16px" class="q-mr-xs text-amber" />
                  Hourly Usage · {{ hourlyTitle }}
                </div>
                <q-btn-toggle v-model="viewMode" toggle-color="primary" :options="[
                  { label: 'Chart', value: 'chart' },
                  { label: 'List', value: 'list' }
                ]" size="sm" dense unelevated />
              </div>

              <div v-if="loadingHourly" class="energy-state-center">
                <q-spinner size="40px" color="primary" />
                <div class="q-mt-sm text-grey-6 text-caption">Loading hourly data...</div>
              </div>

              <div v-else-if="hourlyError" class="energy-state-center">
                <q-icon name="error_outline" size="32px" color="negative" />
                <div class="energy-empty-title">Couldn't load hourly data</div>
                <div class="energy-empty-sub">{{ hourlyError }}</div>
                <q-btn flat color="primary" icon="refresh" label="Try again" class="q-mt-sm" @click="fetchHourly" />
              </div>

              <template v-else-if="hourlyDay">
                <div v-if="hourlyNotice" class="hourly-notice">
                  <q-icon name="info" size="16px" class="q-mr-xs" />{{ hourlyNotice }}
                </div>

                <!-- Hourly list -->
                <div v-if="viewMode === 'list'" class="energy-list-scroll">
                  <div v-for="h in hourlyDay.hours" :key="h.hour" class="energy-list-row">
                    <span class="energy-list-date hourly-list-hour">{{ hourRangeLabel(h.hour) }}</span>
                    <div class="energy-list-bar-wrap">
                      <q-linear-progress :value="hourlyMaxWh > 0 ? (h.energyWh || 0) / hourlyMaxWh : 0"
                        :color="h.source === 'recorder' ? 'blue-4' : 'primary'" track-color="blue-1" size="8px"
                        rounded class="energy-list-bar" />
                    </div>
                    <span class="hourly-list-source">{{ sourceLabel(h.source) }}</span>
                    <q-badge :color="h.energyWh > 0 ? 'positive' : 'grey-5'"
                      :label="h.energyWh == null ? 'No data' : kwh(h.energyWh) + ' kWh'" class="energy-list-badge" />
                  </div>
                </div>

                <!-- Hourly bar chart -->
                <div v-else ref="chartWrap" class="hourly-chart-wrap" @mouseleave="hoverHour = null">
                  <svg class="hourly-chart" :width="HC.width" :height="HC.height" :viewBox="`0 0 ${HC.width} ${HC.height}`" role="img"
                    :aria-label="`Hourly AC energy for ${hourlyTitle}`">
                    <defs>
                      <pattern id="recorderHatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <rect width="5" height="5" fill="#90caf9" />
                        <line x1="0" y1="0" x2="0" y2="5" stroke="#1976d2" stroke-width="1.2" stroke-opacity="0.45" />
                      </pattern>
                    </defs>
                    <g v-for="t in hourlyTicks" :key="'t' + t.wh">
                      <line :x1="HC.left" :x2="HC.right" :y1="hourlyY(t.wh)" :y2="hourlyY(t.wh)"
                        :stroke="t.wh === 0 ? '#cfd8e3' : '#eef2f7'" stroke-width="1" />
                      <text :x="HC.left - 8" :y="hourlyY(t.wh) + 4" text-anchor="end" class="hc-axis">{{ t.label }}</text>
                    </g>
                    <text :x="HC.left - 8" y="12" text-anchor="end" class="hc-axis">kWh</text>
                    <text v-if="hourlyMaxWh === 0" :x="(HC.left + HC.right) / 2" :y="(HC.top + HC.bottom) / 2"
                      text-anchor="middle" class="hc-empty">{{ hasSource('none') ? 'No AC use recorded' : 'No AC use this day' }}</text>
                    <rect v-if="hoverHour != null" :x="slotX(hoverHour)" :y="HC.top" :width="HC.slot"
                      :height="HC.bottom - HC.top" fill="#1976d2" fill-opacity="0.06" />
                    <g v-for="h in hourlyDay.hours" :key="'b' + h.hour">
                      <path v-if="h.energyWh > 0" :d="barPath(h)"
                        :fill="h.source === 'recorder' ? 'url(#recorderHatch)' : '#1976d2'" />
                      <line v-else-if="h.energyWh == null" :x1="slotX(h.hour) + 4" :x2="slotX(h.hour) + HC.slot - 4"
                        :y1="HC.bottom - 1" :y2="HC.bottom - 1" stroke="#bdbdbd" stroke-width="2" stroke-dasharray="2 2" />
                      <rect :x="slotX(h.hour)" :y="HC.top" :width="HC.slot" :height="HC.bottom - HC.top + 16"
                        fill="transparent" @mouseenter="hoverHour = h.hour" @click="hoverHour = h.hour" />
                    </g>
                    <text v-for="hr in [0, 3, 6, 9, 12, 15, 18, 21]" :key="'x' + hr" :x="slotX(hr) + HC.slot / 2"
                      :y="HC.bottom + 18" text-anchor="middle" class="hc-axis">{{ shortHour(hr) }}</text>
                  </svg>
                  <div v-if="hoverInfo" class="hourly-tooltip" :style="{ left: hoverInfo.leftPct + '%' }">
                    <div class="hourly-tooltip-title">{{ hoverInfo.range }}</div>
                    <div class="hourly-tooltip-value">{{ hoverInfo.value }}</div>
                    <div v-if="hoverInfo.runtime" class="hourly-tooltip-sub">{{ hoverInfo.runtime }}</div>
                    <div class="hourly-tooltip-sub">{{ hoverInfo.source }}</div>
                  </div>
                </div>

                <div class="hourly-legend">
                  <span><i class="hl-swatch hl-lg" />{{ hourlyDay.source === 'lg' ? 'From LG' : 'Saved from LG' }}</span>
                  <span v-if="hasSource('recorder')"><i class="hl-swatch hl-rec" />Recorder estimate</span>
                  <span v-if="hasSource('none')"><i class="hl-swatch hl-none" />No data</span>
                </div>
              </template>
            </div>

            <div v-else-if="energyData.length > 0">
              <!-- Toolbar -->
              <div class="energy-chart-toolbar">
                <div class="energy-usage-label">
                  <q-icon name="electric_bolt" size="16px" class="q-mr-xs text-amber" />
                  Energy Usage
                </div>
                <q-btn-toggle v-model="viewMode" toggle-color="primary" :options="[
                  { label: 'Chart', value: 'chart' },
                  { label: 'List', value: 'list' }
                ]" size="sm" dense unelevated />
              </div>

              <!-- List View -->
              <div v-if="viewMode === 'list'" class="energy-list-scroll">
                <div v-for="data in energyData" :key="data.fullDate" class="energy-list-row"
                  :class="{ 'energy-list-row--link': canOpenDay }" @click="openHourly(data.fullDate)"
                  :title="canOpenDay ? 'Show this day by hour' : undefined">
                  <span class="energy-list-date">{{ data.date }}</span>
                  <div class="energy-list-bar-wrap">
                    <q-linear-progress
                      :value="maxEnergy > 0 ? (data.energy / 1000) / maxEnergy : 0"
                      color="primary" track-color="blue-1" size="8px"
                      rounded class="energy-list-bar" />
                  </div>
                  <q-badge
                    :color="data.energy > 0 ? 'positive' : 'grey-5'"
                    :label="data.energyKwh + ' kWh'"
                    class="energy-list-badge"
                  />
                </div>
              </div>

              <!-- Chart View -->
              <div v-else class="line-chart-container">
                <svg class="line-chart" viewBox="0 0 600 220" preserveAspectRatio="none">
                  <line v-for="i in 5" :key="'grid-' + i" :x1="50" :y1="i * 40" :x2="580" :y2="i * 40"
                    stroke="#e8eef5" stroke-width="1" />
                  <text v-for="(data, index) in energyData" :key="'label-' + index" :x="getXPosition(index)" y="215"
                    text-anchor="middle" font-size="10" fill="#999">{{ index % labelInterval === 0 ? data.date : '' }}</text>
                  <text v-for="i in 6" :key="'ylabel-' + i" x="45" :y="200 - (i - 1) * 40 + 5" text-anchor="end"
                    font-size="10" fill="#999">{{ ((maxEnergy / 5) * (i - 1)).toFixed(1) }}</text>
                  <polyline :points="linePoints" fill="none" stroke="#1976d2" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
                  <polygon :points="areaPoints" fill="rgba(25, 118, 210, 0.08)" />
                  <circle v-for="(data, index) in energyData" :key="'point-' + index"
                    :cx="getXPosition(index)" :cy="getYPosition(data.energy)"
                    r="4" :fill="data.energy > 0 ? '#1976d2' : '#ccc'" stroke="white" stroke-width="2"
                    :style="canOpenDay ? 'cursor:pointer' : ''" @click="openHourly(data.fullDate)">
                    <title>{{ data.date }}: {{ data.energyKwh }} kWh{{ canOpenDay ? ' (click for hours)' : '' }}</title>
                  </circle>
                </svg>
              </div>
            </div>

            <!-- Loading -->
            <div v-else-if="loadingEnergy" class="energy-state-center">
              <q-spinner size="40px" color="primary" />
              <div class="q-mt-sm text-grey-6 text-caption">Loading energy data...</div>
            </div>

            <!-- Empty -->
            <div v-else class="energy-state-center">
              <div class="energy-empty-icon">
                <q-icon name="analytics" size="32px" color="blue-3" />
              </div>
              <div class="energy-empty-title">No data yet</div>
              <div class="energy-empty-sub">Select a date range to view energy usage</div>
            </div>

          </div>
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { useDeviceStore } from 'src/stores/deviceStore';
import { useAuthStore } from 'src/stores/authStore';
import ProfileMenu from 'src/components/ProfileMenu.vue';
import BillCalculatorModal from 'src/components/BillCalculatorModal.vue';
import MonthRangePicker from 'src/components/MonthRangePicker.vue';
import { acEnergyApi } from 'src/services/acEnergyApi';

const router = useRouter();
const $q = useQuasar();
const deviceStore = useDeviceStore();
const authStore = useAuthStore();

const deviceId = ref(deviceStore.selectedDevice?.deviceId || '');
const deviceName = ref(deviceStore.selectedDevice?.name || 'Device');
const deviceType = ref(deviceStore.selectedDevice?.type || 'Unknown');

const baseUrl = 'https://api-kic.lgthinq.com';
const patToken = ref('');
const country = ref('PH');
const clientId = 'quasar-dashboard-001';
const apiKey = 'v6GFvkweNo7DK7yD3ylIZ9w52aKBU0eJ7wLXkSR3';

const loading = ref(false);
const loadingEnergy = ref(false);
const deviceStatus = ref(null);
const energyData = ref([]);
const viewMode = ref('list');
const periodType = ref('DAILY');
// Hourly data comes from the LG account connected on the server, which is the AC.
const isAircon = computed(() => /air\s*conditioner/i.test(deviceType.value));
const periodOptions = computed(() => [
  ...(isAircon.value ? [{ label: 'Hourly (one day)', value: 'HOURLY' }] : []),
  { label: 'Daily', value: 'DAILY' },
  { label: 'Monthly', value: 'MONTHLY' }
]);
const dateRangeModel = ref({ from: getDefaultStartDate(true), to: getDefaultEndDate(true) });
const monthRangeModel = ref({ from: new Date(new Date().getFullYear(), new Date().getMonth(), 1), to: new Date(new Date().getFullYear(), new Date().getMonth(), 1) });
const dateRange = ref({ startDate: getDefaultStartDate(), endDate: getDefaultEndDate() });

const showBillCalculator = ref(false);

const calendarWrapRef = ref(null);
const calendarWidth = ref('auto');

// Formatted date range string for display in the bill result
const displayDateRange = computed(() => {
  if (periodType.value === 'DAILY' && dateRangeModel.value?.from && dateRangeModel.value?.to) {
    return `${dateRangeModel.value.from} – ${dateRangeModel.value.to}`;
  } else if (periodType.value === 'MONTHLY' && monthRangeModel.value?.from && monthRangeModel.value?.to) {
    const fmt = (d) => `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    return `${fmt(monthRangeModel.value.from)} – ${fmt(monthRangeModel.value.to)}`;
  }
  return '';
});

const measureCalendarWidth = () => {
  nextTick(() => {
    if (calendarWrapRef.value) {
      const cal = calendarWrapRef.value.querySelector('.q-date');
      if (cal) calendarWidth.value = cal.offsetWidth + 'px';
    }
  });
};

const generateMessageId = () => Math.random().toString(36).substring(2, 24);

function getDefaultStartDate(forDisplay = false) {
  const d = new Date(); d.setDate(1);
  return forDisplay ? formatDateForDisplay(d) : formatDateForAPI(d);
}
function getDefaultEndDate(forDisplay = false) {
  const d = new Date();
  return forDisplay ? formatDateForDisplay(d) : formatDateForAPI(d);
}
function formatDateForAPI(d) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}
function formatDateForDisplay(d) {
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}
function parseDisplayDate(s) { return s.replace(/\//g, ''); }
const onPeriodTypeChange = (type) => {
  if (type === 'HOURLY') {
    // The daily/monthly range (and what the AI page reads) is left as it was.
    viewMode.value = 'chart';
    fetchHourly();
    measureCalendarWidth();
    return;
  }
  if (type === 'DAILY') {
    dateRangeModel.value = { from: getDefaultStartDate(true), to: getDefaultEndDate(true) };
    dateRange.value = { startDate: getDefaultStartDate(), endDate: getDefaultEndDate() };
  } else {
    const now = new Date();
    monthRangeModel.value = { from: new Date(now.getFullYear(), now.getMonth(), 1), to: new Date(now.getFullYear(), now.getMonth(), 1) };
    const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, '0');
    dateRange.value = { startDate: `${y}${m}`, endDate: `${y}${m}` };
  }
  // Save to store
  deviceStore.setDateRange(dateRange.value, type);
  fetchEnergyData();
  measureCalendarWidth();
};

const onDateRangeChange = (v) => {
  if (v?.from && v?.to) {
    const from = new Date(v.from.replace(/\//g, '-'));
    const to = new Date(v.to.replace(/\//g, '-'));
    const diffDays = Math.round((to - from) / (1000 * 60 * 60 * 24)) + 1;

    if (diffDays > 32) {
      $q.notify({
        type: 'warning',
        message: `Selected range is ${diffDays} days. Please select up to 32 days to match your billing period.`,
        icon: 'event_busy',
        timeout: 3000
      });
      dateRangeModel.value = { from: getDefaultStartDate(true), to: getDefaultEndDate(true) };
      dateRange.value.startDate = getDefaultStartDate();
      dateRange.value.endDate = getDefaultEndDate();
      return;
    }

    dateRange.value.startDate = parseDisplayDate(v.from);
    dateRange.value.endDate = parseDisplayDate(v.to);
    // Save to store
    deviceStore.setDateRange(dateRange.value, periodType.value);
    fetchEnergyData();
  }
};

const onMonthRangeChange = (v) => {
  if (v?.from && v?.to) {
    const yf = v.from.getFullYear(), mf = String(v.from.getMonth() + 1).padStart(2, '0');
    const yt = v.to.getFullYear(), mt = String(v.to.getMonth() + 1).padStart(2, '0');
    dateRange.value = { startDate: `${yf}${mf}`, endDate: `${yt}${mt}` };
    deviceStore.setDateRange(dateRange.value, periodType.value);
    fetchEnergyData();
  }
};


const labelInterval = computed(() => {
  const len = energyData.value.length;
  if (len <= 10) return 1;
  if (len <= 16) return 2;
  if (len <= 24) return 3;
  return 4;
});

const maxEnergy = computed(() => {
  if (!energyData.value.length) return 0;
  return Math.max(...energyData.value.map(d => d.energy)) / 1000;
});

const getXPosition = (i) => 50 + i * (530 / (energyData.value.length - 1 || 1));
const getYPosition = (e) => maxEnergy.value === 0 ? 200 : 200 - (e / 1000 / maxEnergy.value) * 200;

const linePoints = computed(() => energyData.value.map((d, i) => `${getXPosition(i)},${getYPosition(d.energy)}`).join(' '));
const areaPoints = computed(() => {
  const pts = energyData.value.map((d, i) => `${getXPosition(i)},${getYPosition(d.energy)}`).join(' ');
  return `${pts} ${getXPosition(energyData.value.length - 1)},200 ${getXPosition(0)},200`;
});

// ---- Hourly view ----------------------------------------------------------
const hourlyDate = ref(formatDateForDisplay(new Date()));   // YYYY/MM/DD
const hourlyDay = ref(null);
const loadingHourly = ref(false);
const hourlyError = ref('');
const hoverHour = ref(null);
let hourlyRequest = 0;

const canOpenDay = computed(() => isAircon.value && periodType.value === 'DAILY');
const notFuture = (d) => d <= formatDateForDisplay(new Date());

const fetchHourly = async () => {
  const req = ++hourlyRequest;
  loadingHourly.value = true;
  hourlyError.value = '';
  hoverHour.value = null;
  try {
    const day = await acEnergyApi.hourly(hourlyDate.value.replace(/\//g, '-'));
    if (req === hourlyRequest) hourlyDay.value = day;
  } catch (err) {
    if (req === hourlyRequest) { hourlyDay.value = null; hourlyError.value = err.message; }
  } finally {
    if (req === hourlyRequest) loadingHourly.value = false;
  }
};

const onHourlyDateChange = (v) => { if (v) fetchHourly(); };

/** From the daily list/chart: show that day (YYYYMMDD) by hour. */
const openHourly = (yyyymmdd) => {
  if (!canOpenDay.value) return;
  hourlyDate.value = `${yyyymmdd.slice(0, 4)}/${yyyymmdd.slice(4, 6)}/${yyyymmdd.slice(6, 8)}`;
  periodType.value = 'HOURLY';
  onPeriodTypeChange('HOURLY');
};

const hourlyTitle = computed(() => {
  const [y, m, d] = hourlyDate.value.split('/').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
});

const kwh = (wh) => (wh / 1000).toFixed(2);
const shortHour = (h) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`;
const fullHour = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;
const hourRangeLabel = (h) => `${fullHour(h)}–${fullHour(h + 1)}`;
const SOURCE_LABELS = { lg: 'From LG', supabase: 'Saved from LG', recorder: 'Recorder estimate', none: 'No data' };
const sourceLabel = (s) => SOURCE_LABELS[s] || s;
const hasSource = (s) => !!hourlyDay.value?.hours.some((h) => h.source === s);

// Why the day isn't straight from LG, if it isn't.
const hourlyNotice = computed(() => {
  const day = hourlyDay.value;
  if (!day) return '';
  const parts = [];
  if (day.source === 'fallback') {
    const kind = day.lg?.kind;
    if (kind === 'NOT_CONNECTED') parts.push('LG account not connected (profile menu → LG account), so this shows saved data.');
    else if (kind === 'NEEDS_RECONNECT' || kind === 'CREDENTIALS') parts.push('LG needs you to sign in again (profile menu → LG account). Showing saved data.');
    else if (kind === 'COOLDOWN' || kind === 'BLOCKED') {
      const until = day.lg?.cooldownUntil ? ` until ${new Date(day.lg.cooldownUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '';
      parts.push(`LG is paused${until}. Showing saved data.`);
    } else parts.push("LG didn't answer, so this shows saved data.");
  }
  if (day.untimedWh > 0) parts.push(`Total includes ${kwh(day.untimedWh)} kWh the recorder couldn't place in a specific hour.`);
  return parts.join(' ');
});

// Chart geometry (SVG units). 24 slots; bars leave a gap so neighbours never touch.
// Drawn at the container's real width (1 SVG unit = 1px) so text stays its true size.
const chartWrap = ref(null);
const chartWidth = ref(900);
let chartObserver = null;
watch(chartWrap, (el) => {
  chartObserver?.disconnect();
  if (!el) return;
  chartObserver = new ResizeObserver(([entry]) => { chartWidth.value = Math.max(320, Math.round(entry.contentRect.width)); });
  chartObserver.observe(el);
});
onBeforeUnmount(() => chartObserver?.disconnect());
const HC = computed(() => {
  const width = chartWidth.value, left = 52, right = width - 8;
  return { width, height: 266, left, right, top: 30, bottom: 238, gap: 6, slot: (right - left) / 24 };
});

const hourlyMaxWh = computed(() => Math.max(0, ...(hourlyDay.value?.hours || []).map((h) => h.energyWh || 0)));
// A "nice" axis top and 4 equal steps (in Wh).
const hourlyAxis = computed(() => {
  const max = hourlyMaxWh.value || 400;
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((f) => f * mag).find((s) => s >= raw);
  return { step, top: step * 4, decimals: step < 10 ? 3 : 2 };
});
const hourlyTicks = computed(() => [0, 1, 2, 3, 4].map((i) => {
  const wh = i * hourlyAxis.value.step;
  return { wh, label: (wh / 1000).toFixed(hourlyAxis.value.decimals) };
}));
const hourlyY = (wh) => HC.value.bottom - (wh / hourlyAxis.value.top) * (HC.value.bottom - HC.value.top);
const slotX = (hour) => HC.value.left + hour * HC.value.slot;
// Bar with 4px rounded top, flat on the baseline.
const barPath = (h) => {
  const { gap, slot, bottom } = HC.value;
  const x = slotX(h.hour) + gap / 2;
  const w = slot - gap;
  const y = hourlyY(h.energyWh);
  const r = Math.min(4, w / 2, bottom - y);
  return `M${x},${bottom}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${bottom}Z`;
};

const hoverInfo = computed(() => {
  const h = hourlyDay.value?.hours[hoverHour.value];
  if (!h) return null;
  const mins = h.operationSec != null ? Math.round(h.operationSec / 60) : null;
  return {
    leftPct: Math.min(88, Math.max(12, ((slotX(h.hour) + HC.value.slot / 2) / HC.value.width) * 100)),
    range: hourRangeLabel(h.hour),
    value: h.energyWh == null ? 'No data' : `${kwh(h.energyWh)} kWh`,
    runtime: mins ? `AC ran ${mins} min` : '',
    source: sourceLabel(h.source)
  };
});

const energyStats = computed(() => {
  if (periodType.value === 'HOURLY') {
    const day = hourlyDay.value;
    if (!day) return null;
    const hours = day.hours.filter((h) => h.energyWh != null);
    const total = hours.reduce((s, h) => s + h.energyWh, 0) + (day.untimedWh || 0);
    const active = hours.filter((h) => h.energyWh > 0);
    const peak = active.reduce((m, h) => (h.energyWh > m.energyWh ? h : m), active[0] || { energyWh: 0 });
    return {
      total: kwh(total),
      average: active.length ? kwh(active.reduce((s, h) => s + h.energyWh, 0) / active.length) : '0.00',
      avgLabel: 'Avg / active hr',
      daysActive: active.length,
      activeLabel: 'Hours Active',
      maxDayKwh: kwh(peak.energyWh),
      peakLabel: peak.hour != null ? `Peak · ${shortHour(peak.hour)}` : 'Peak hour'
    };
  }
  if (!energyData.value.length) return null;
  const total = energyData.value.reduce((s, d) => s + d.energy, 0);
  const active = energyData.value.filter(d => d.energy > 0).length;
  const avg = active > 0 ? total / active : 0;
  const max = energyData.value.reduce((m, d) => d.energy > m.energy ? d : m, energyData.value[0]);
  return {
    total: (total / 1000).toFixed(2),
    average: (avg / 1000).toFixed(2),
    daysActive: active,
    maxDayKwh: (max.energy / 1000).toFixed(2)
  };
});

const fetchDeviceStatus = async () => {
  try {
    const res = await fetch(`${baseUrl}/devices/${deviceId.value}/state`, {
      headers: { 'Authorization': `Bearer ${patToken.value}`, 'x-message-id': generateMessageId(), 'x-country': country.value, 'x-client-id': clientId, 'x-api-key': apiKey }
    });
    const data = await res.json();
    if (data.response) deviceStatus.value = data.response;
    else throw new Error(data.error?.message || 'Failed to fetch device status');
  } catch (err) {
    $q.notify({ type: 'negative', message: `Error loading status: ${err.message}`, icon: 'error' });
  }
};

const fetchEnergyData = async () => {
  loadingEnergy.value = true;
  try {
    const res = await fetch(`${baseUrl}/devices/energy/${deviceId.value}/usage?period=${periodType.value}&startDate=${dateRange.value.startDate}&endDate=${dateRange.value.endDate}`, {
      headers: { 'Authorization': `Bearer ${patToken.value}`, 'x-message-id': generateMessageId(), 'x-country': country.value, 'x-client-id': clientId, 'x-api-key': apiKey }
    });
    const data = await res.json();
    if (data.response?.result?.dataList) {
      energyData.value = data.response.result.dataList.map(item => {
        const d = item.usedDate;
        const label = periodType.value === 'DAILY'
          ? `${d.substring(4, 6)}/${d.substring(6, 8)}`
          : `${d.substring(0, 4)}/${d.substring(4, 6)}`;
        return { date: label, fullDate: d, energy: item.energyUsage, energyKwh: (item.energyUsage / 1000).toFixed(2) };
      });
      $q.notify({ type: 'positive', message: 'Energy data loaded successfully', icon: 'check_circle' });
    } else throw new Error('No energy data available');
  } catch (err) {
    $q.notify({ type: 'negative', message: `Error loading energy data: ${err.message}`, icon: 'error' });
  } finally {
    loadingEnergy.value = false;
  }
};

const refreshAll = async () => {
  loading.value = true;
  await fetchDeviceStatus();
  loading.value = false;
};

const goBack = () => router.push('/');


onMounted(async () => {
  if (!deviceStore.selectedDevice) {
    router.push('/'); return;
  }
  const credentials = await authStore.loadCredentials();
  if (!credentials) {
    $q.notify({ type: 'negative', message: 'No authentication token found. Please login again.', icon: 'error' });
    router.push('/signin'); return;
  }
  patToken.value = credentials.patToken;
  country.value = credentials.country;
  refreshAll();
  fetchEnergyData();
  measureCalendarWidth();
});


// Navigation to AI Insights
const goToAIInsights = () => {
  // Save current date range before navigating
  deviceStore.setDateRange(dateRange.value, periodType.value);
  router.push({
    name: 'ai-insights',
    params: { deviceId: deviceId.value },
    query: {
      name: deviceName.value,
      type: deviceType.value
    }
  });
};
</script>

<style scoped>
.bill-calculator-card {
  width: 90vw;
  max-width: 480px;
}

.stat-card {
  border-left: 3px solid #1976d2;
  transition: all 0.2s ease;
  height: 100%;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.line-chart-container {
  width: 100%;
  padding: 10px 0;
}

.line-chart {
  display: block;
  width: 100%;
  height: 280px;
}

.line-chart circle:hover {
  r: 6;
  cursor: pointer;
}


@keyframes pulse {

  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(156, 39, 176, 0.7);
  }

  50% {
    box-shadow: 0 0 0 8px rgba(156, 39, 176, 0);
  }
}

.pulse-button {
  animation: pulse 2s infinite;
}

.stat-card-modern {
  border-radius: 12px;
  background: linear-gradient(145deg, #fff, #f1f5f9);
}

/* ── Energy Section ── */
.energy-section {
  border-radius: 16px;
  background: white;
  border: 1px solid #e8eef5;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(25, 118, 210, 0.06);
}

/* Header */
.energy-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 18px;
  background: linear-gradient(135deg, #1565c0 0%, #1976d2 60%, #1e88e5 100%);
}
.energy-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.energy-header-icon {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  background: rgba(255,255,255,0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.energy-title {
  font-size: 17px;
  font-weight: 700;
  color: white;
  line-height: 1.2;
}
.energy-subtitle {
  font-size: 12px;
  color: rgba(255,255,255,0.7);
}

/* Stat chips in header */
.energy-stats {
  display: flex;
  align-items: center;
  background: rgba(255,255,255,0.12);
  border-radius: 12px;
  padding: 8px 16px;
  gap: 16px;
  flex-wrap: wrap;
}
.energy-stat-chip {
  text-align: center;
}
.energy-stat-value {
  font-size: 18px;
  font-weight: 800;
  line-height: 1.1;
}
.energy-stat-label {
  font-size: 10px;
  color: rgba(255,255,255,0.75);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.3px;
  margin-top: 2px;
}
.energy-stat-divider {
  width: 1px;
  height: 30px;
  background: rgba(255,255,255,0.25);
}

/* Body */
.energy-body {
  display: flex;
  gap: 0;
}

/* Calendar panel */
.energy-calendar-panel {
  width: 290px;
  flex-shrink: 0;
  border-right: 1px solid #e8eef5;
  padding: 18px 16px;
  background: #fafcff;
}

/* ── Mobile responsiveness ── */
@media (max-width: 599px) {
  .energy-header {
    flex-direction: column;
    align-items: flex-start;
    padding: 14px 16px;
  }

  .energy-stats {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding: 10px 12px;
  }

  .energy-stat-divider {
    display: none;
  }

  .energy-stat-chip {
    background: rgba(255,255,255,0.1);
    border-radius: 8px;
    padding: 6px 8px;
  }

  .energy-stat-value {
    font-size: 16px;
  }

  .energy-body {
    flex-direction: column;
  }

  .energy-calendar-panel {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid #e8eef5;
    padding: 14px 12px;
  }

  .energy-chart-panel {
    padding: 14px 12px;
    min-height: 260px;
  }

  .energy-list-scroll {
    max-height: 260px;
  }
}
.energy-panel-label {
  display: flex;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  color: #555;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 12px;
}

/* Chart panel */
.energy-chart-panel {
  flex: 1;
  padding: 18px 20px;
  min-height: 320px;
  display: flex;
  flex-direction: column;
}
.energy-chart-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.energy-usage-label {
  display: flex;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: #444;
}

/* List view */
.energy-list-scroll {
  flex: 1;
  overflow-y: auto;
  max-height: 320px;
  padding-right: 4px;
}
.energy-list-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 7px 4px;
  border-bottom: 1px solid #f0f4f8;
}
.energy-list-row:last-child { border-bottom: none; }
.energy-list-date {
  font-size: 13px;
  color: #555;
  width: 46px;
  flex-shrink: 0;
}
.energy-list-bar-wrap {
  flex: 1;
}
.energy-list-bar {
  border-radius: 99px;
}
.energy-list-badge {
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  flex-shrink: 0;
}

/* Empty / loading states */
.energy-state-center {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  text-align: center;
}
.energy-empty-icon {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  background: #e3f2fd;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
}
.energy-empty-title {
  font-size: 15px;
  font-weight: 600;
  color: #444;
  margin-bottom: 4px;
}
.energy-empty-sub {
  font-size: 12px;
  color: #aaa;
}

/* Daily rows that open the hourly view */
.energy-list-row--link { cursor: pointer; border-radius: 6px; }
.energy-list-row--link:hover { background: #f3f8fd; }

/* Hourly view */
.hourly-notice {
  display: flex;
  align-items: flex-start;
  font-size: 12px;
  color: #6b5900;
  background: #fff8e1;
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 10px;
}
.hourly-chart-wrap { position: relative; }
.hourly-chart { display: block; }
.hourly-chart .hc-axis { font-size: 12px; fill: #8a94a3; }
.hourly-chart .hc-empty { font-size: 14px; fill: #9aa3ae; }
.hourly-tooltip {
  position: absolute;
  top: 0;
  transform: translateX(-50%);
  pointer-events: none;
  background: #fff;
  border: 1px solid #e3e9f1;
  border-radius: 8px;
  box-shadow: 0 4px 14px rgba(15, 40, 80, 0.12);
  padding: 6px 10px;
  font-size: 12px;
  color: #333;
  white-space: nowrap;
}
.hourly-tooltip-title { font-weight: 600; color: #555; }
.hourly-tooltip-value { font-size: 14px; font-weight: 700; color: #222; }
.hourly-tooltip-sub { color: #8a94a3; }
.hourly-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 6px;
  font-size: 12px;
  color: #666;
}
.hourly-legend span { display: inline-flex; align-items: center; gap: 6px; }
.hl-swatch { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
.hl-lg { background: #1976d2; }
.hl-rec { background: repeating-linear-gradient(45deg, #90caf9 0 3px, #6aa8de 3px 5px); }
.hl-none { height: 0; border-top: 2px dashed #bdbdbd; border-radius: 0; }
.hourly-list-hour { width: 92px; }
.hourly-list-source { font-size: 11px; color: #9aa3ae; width: 104px; flex-shrink: 0; text-align: right; }

:deep(.q-date__view) {
  min-height: unset;
}

:deep(.q-date__calendar-days-container) {
  min-height: unset;
}
</style>
