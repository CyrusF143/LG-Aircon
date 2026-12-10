<script setup>
import { ref } from 'vue'
import {
  BarChart3,
  CalendarRange,
  Clock,
  Eye,
  EyeOff,
  Fan,
  KeyRound,
  Mail,
  Plus,
  RefreshCw,
  Table2,
  Thermometer,
  Trash2,
  Wallet,
  Zap,
} from 'lucide-vue-next'
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Figure,
  IconButton,
  Input,
  Logo,
  PageHeader,
  Panel,
  SegmentedControl,
  Select,
  Sheet,
  Skeleton,
  StatTile,
  StatusPill,
  ThemeToggle,
} from 'src/components/ui'
import { toast } from 'src/composables/useToast'
import { fmtDate, fmtKwh, fmtNumber, fmtTemp } from 'src/lib/format'
import { describeState } from 'src/lib/device'
import BarChart from 'src/components/charts/BarChart.vue'
import SparkBars from 'src/components/charts/SparkBars.vue'
import UsageTable from 'src/components/charts/UsageTable.vue'
import HourlyView from 'src/components/energy/HourlyView.vue'
import DayField from 'src/components/energy/DayField.vue'
import DayRangeField from 'src/components/energy/DayRangeField.vue'
import MonthRangeField from 'src/components/energy/MonthRangeField.vue'
import StatusHero from 'src/components/dashboard/StatusHero.vue'
import ShortcutTile from 'src/components/dashboard/ShortcutTile.vue'
import BillReceipt from 'src/components/billing/BillReceipt.vue'
import BillCalculatorDialog from 'src/components/billing/BillCalculatorDialog.vue'
import InsightsContext from 'src/components/insights/InsightsContext.vue'
import ChatHistory from 'src/components/insights/ChatHistory.vue'
import CopilotChatMount from 'src/components/CopilotChatMount.vue'

// Dev-only page (route /_ui): every primitive in one place, to check both themes.

const period = ref('daily')
const view = ref('chart')
const model = ref('gemini-2.5-flash')
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const dialogOpen = ref(false)
const sheetSide = ref('bottom')
const sheetOpen = ref(false)
const loadingTiles = ref(false)
const busy = ref(false)

const openSheet = (side) => {
  sheetSide.value = side
  sheetOpen.value = true
}
const fakeLoad = () => {
  loadingTiles.value = true
  setTimeout(() => (loadingTiles.value = false), 1500)
}
const fakeSave = () => {
  busy.value = true
  setTimeout(() => {
    busy.value = false
    dialogOpen.value = false
    toast.success('Bill saved', 'Nov 5 – Dec 4 · ₱1,284.60')
  }, 900)
}

const swatches = [
  { name: 'page', class: 'bg-page' },
  { name: 'surface', class: 'bg-surface' },
  { name: 'ink', class: 'bg-ink' },
  { name: 'primary', class: 'bg-brand' },
  { name: 'muted', class: 'bg-muted' },
  { name: 'border', class: 'bg-border' },
  { name: 'destructive', class: 'bg-destructive' },
]
const series = [
  { name: 'energy', class: 'bg-energy', label: 'AC energy (kWh)' },
  { name: 'cost', class: 'bg-cost', label: 'Money (₱)' },
  { name: 'temp', class: 'bg-temp', label: 'Temperature' },
  { name: 'estimate', class: 'bg-estimate', label: 'Recorder estimate' },
  { name: 'nodata', class: 'bg-nodata', label: 'No data' },
]
const statuses = ['live', 'running', 'paused', 'stale', 'off', 'offline', 'error']
const models = [
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', description: 'Fast, good for everyday questions' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', description: 'Slower, deeper analysis' },
]
// Fake 24-hour bars for the mini chart.
// Phase 4 samples: one day by hour, a month by day, a live status.
const sampleDay = {
  date: '2026-12-09',
  source: 'fallback',
  lg: { kind: 'COOLDOWN', cooldownUntil: Date.now() + 3600_000 },
  untimedWh: 120,
  hours: Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    energyWh: h < 2 ? null : h >= 13 && h <= 23 ? Math.round(300 + Math.sin(h / 2) * 220) : h < 6 ? 180 : 0,
    operationSec: h >= 13 && h <= 23 ? 2400 : null,
    source: h < 2 ? 'none' : h >= 20 ? 'recorder' : 'supabase',
  })),
}
const sampleDays = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(2026, 10, i + 1)
  return { key: String(i), date: d, label: String(i + 1), value: i % 7 === 3 ? 0 : 2 + Math.sin(i / 3) * 1.6 + (i % 4) * 0.4, title: fmtDate(d), lines: ['Click to see its hours'] }
})
const sampleDayPick = ref('2026-12-09')
const sampleRange = ref({ from: '2026-12-01', to: '2026-12-10' })
const sampleMonths = ref({ from: '2026-01', to: '2026-12' })
const sampleState = describeState({
  operation: { airConOperationMode: 'POWER_ON' },
  airConJobMode: { currentJobMode: 'COOL' },
  temperature: { currentTemperature: 26.5, targetTemperature: 24, unit: 'C' },
  airFlow: { windStrength: 'HIGH', windStep: 3 },
  display: { light: true },
})
const sampleDevice = { name: 'Bedroom aircon', model: 'RAC_056905_WW', type: 'Air Conditioner' }
const picked = ref('')
const calcOpen = ref(false)
const sampleBill = {
  dateRange: '2026/11/01 – 2026/11/30',
  householdAmountDue: 3450,
  householdTotalKwh: 286,
  ratePerKwh: 12.06,
  deviceTotalKwh: 48.2,
  avgKwhPerDay: 2.41,
  daysActive: 20,
  peakDayKwh: 4.77,
  calculatedBill: 581.29,
  savedAt: '2026-12-01T03:20:00.000Z',
}

const hours = Array.from({ length: 24 }, (_, h) => (h >= 13 && h <= 23 ? 0.3 + Math.sin(h / 3) * 0.25 + (h % 3) * 0.08 : h < 3 ? 0.2 : 0))

// Phase 6 samples
const sampleChat = ref(null)
const chatShown = ref(false)
const sampleMessages = [
  { role: 'user', text: 'Why was my usage so high on Dec 4?' },
  {
    role: 'model',
    text: [
      'Dec 4 used **7.81 kWh**, your peak day. It was 33°C outside and the unit ran about 11 hours.',
      '',
      '- Set it to 25°C instead of 22°C',
      '- Clean the filter (last cleaned in October)',
    ].join('\n'),
  },
]
const sampleSessions = [
  { id: 'a', savedAt: '2026-12-08T10:15:00.000Z', period: 'Dec 2026', messages: [{ role: 'user', text: 'How can I lower my bill this month?' }] },
  { id: 'b', savedAt: '2026-12-02T20:40:00.000Z', period: 'Nov 2026', messages: [{ role: 'user', text: 'Compare November with October and tell me which week used the most energy and why that might be.' }] },
  { id: 'c', savedAt: '2026-11-20T08:00:00.000Z', preview: 'Older chat with a summary', messages: [] },
]
</script>

<template>
  <div class="relative min-h-dvh bg-page">
    <!-- Sky backdrop (Phase 2 moves this into AppShell) -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden">
      <div class="absolute inset-0 bg-gradient-to-b from-page-top via-page-mid to-page" />
      <div class="absolute -right-24 -top-32 size-96 rounded-full bg-sky-200/50 blur-3xl dark:bg-sky-200/20" />
      <div class="absolute -left-24 top-10 size-80 rounded-full bg-surface/70 blur-3xl" />
    </div>

    <header class="sticky top-0 z-20 border-b border-surface/60 bg-header/75 backdrop-blur-xl">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <div class="flex items-center gap-2">
          <Badge variant="warning">Dev preview</Badge>
          <ThemeToggle />
        </div>
      </div>
    </header>

    <main class="relative mx-auto max-w-7xl space-y-8 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      <PageHeader title="Design system" subtitle="Every UI primitive, in the current theme. Use the toggle to compare.">
        <template #actions>
          <Button variant="outline" @click="fakeLoad"><RefreshCw />Simulate loading</Button>
          <Button @click="dialogOpen = true"><Plus />Open dialog</Button>
        </template>
      </PageHeader>

      <!-- KPI tiles -->
      <section aria-label="Stat tiles" class="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        <StatTile label="Today" :value="fmtKwh(3.42)" unit="kWh" caption="+12% vs yesterday" :icon="Zap" tone="energy" :loading="loadingTiles" />
        <StatTile label="Est. cost today" :value="fmtNumber(41.2, 2)" unit="₱" unit-first caption="at ₱12.05 / kWh (estimate)" :icon="Wallet" tone="cost" :loading="loadingTiles" />
        <StatTile label="Room" :value="fmtTemp(26)" caption="Target 24°C" :icon="Thermometer" tone="temp" :loading="loadingTiles" />
        <StatTile label="Running" value="6.5" unit="h" caption="Peak 9 PM–10 PM" :icon="Clock" tone="neutral" :loading="loadingTiles" />
      </section>

      <div class="grid gap-6 lg:grid-cols-3">
        <!-- Hero-style panel -->
        <Panel class="lg:col-span-2" title="Living room AC" description="LG Dual Inverter · RAC_056905_WW">
          <template #actions>
            <StatusPill status="running" />
            <IconButton label="Refresh"><RefreshCw /></IconButton>
          </template>
          <div class="flex flex-wrap items-end gap-x-10 gap-y-4">
            <div>
              <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Room</p>
              <Figure value="26" unit="°C" class="text-5xl font-semibold" />
            </div>
            <div>
              <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Target</p>
              <Figure value="24" unit="°C" class="text-3xl font-semibold text-slate-600" />
            </div>
            <div class="flex items-center gap-2 text-sm text-slate-600"><Fan class="size-4 text-sky-500" />Fan · Auto</div>
          </div>
          <div class="mt-6 flex h-28 items-end gap-1" role="img" aria-label="Example hourly bars">
            <div
              v-for="(v, h) in hours"
              :key="h"
              :class="['flex-1 rounded-t-md', v === 0 ? 'bg-nodata/50 h-1' : h > 20 ? 'bg-estimate' : 'bg-energy']"
              :style="v ? { height: `${Math.round(v * 160)}%`, maxHeight: '100%' } : undefined"
            />
          </div>
          <div class="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
            <span v-for="s in series.slice(0, 1).concat(series.slice(3))" :key="s.name" class="inline-flex items-center gap-1.5">
              <span :class="['size-2.5 rounded-sm', s.class]" />{{ s.label }}
            </span>
          </div>
        </Panel>

        <!-- Form controls -->
        <Panel title="Form controls">
          <div class="space-y-4">
            <Input v-model="email" label="LG account email" type="email" placeholder="you@example.com" required>
              <template #leading><Mail /></template>
            </Input>
            <Input
              v-model="password"
              label="Password"
              :type="showPassword ? 'text' : 'password'"
              :error="password && password.length < 6 ? 'At least 6 characters' : ''"
              hint="Stored encrypted on the server"
            >
              <template #leading><KeyRound /></template>
              <template #trailing>
                <IconButton :label="showPassword ? 'Hide password' : 'Show password'" size="icon-sm" :tooltip="false" @click="showPassword = !showPassword">
                  <EyeOff v-if="showPassword" /><Eye v-else />
                </IconButton>
              </template>
            </Input>
            <Select v-model="model" :options="models" label="AI model" />
            <div class="flex flex-wrap items-center gap-2">
              <SegmentedControl
                v-model="period"
                label="Period"
                :options="[
                  { value: 'hourly', label: 'Hourly' },
                  { value: 'daily', label: 'Daily' },
                  { value: 'monthly', label: 'Monthly' },
                ]"
              />
              <SegmentedControl
                v-model="view"
                label="View"
                icon-only
                :options="[
                  { value: 'chart', label: 'Chart', icon: BarChart3 },
                  { value: 'table', label: 'Table', icon: Table2 },
                ]"
              />
            </div>
          </div>
        </Panel>
      </div>

      <div class="grid gap-6 lg:grid-cols-2">
        <Panel title="Buttons">
          <div class="flex flex-wrap items-center gap-2">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive"><Trash2 />Delete</Button>
            <Button variant="link">Link</Button>
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm">Small</Button>
            <Button size="lg">Large</Button>
            <Button loading>Saving</Button>
            <Button disabled>Disabled</Button>
            <IconButton label="Refresh data" variant="outline"><RefreshCw /></IconButton>
          </div>
        </Panel>

        <Panel title="Badges & status">
          <div class="flex flex-wrap gap-2">
            <StatusPill v-for="s in statuses" :key="s" :status="s" />
          </div>
          <div class="mt-3 flex flex-wrap gap-2">
            <Badge>Neutral</Badge>
            <Badge variant="info">From LG</Badge>
            <Badge variant="success">Active</Badge>
            <Badge variant="warning">Estimate</Badge>
            <Badge variant="danger">Needs reconnect</Badge>
            <Badge variant="brand">AI</Badge>
          </div>
        </Panel>

        <Panel title="Overlays">
          <div class="flex flex-wrap gap-2">
            <Button variant="outline" @click="dialogOpen = true">Dialog</Button>
            <Button variant="outline" @click="openSheet('bottom')">Bottom sheet</Button>
            <Button variant="outline" @click="openSheet('left')">Left drawer</Button>
            <Button variant="outline" @click="openSheet('right')">Right rail</Button>
          </div>
          <div class="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" @click="toast.success('Saved', 'Your settings were updated')">Success toast</Button>
            <Button variant="secondary" @click="toast.warning('LG paused', 'Showing saved data until 14:20')">Warning toast</Button>
            <Button variant="secondary" @click="toast.error('Couldn\'t reach LG', 'Check your connection and try again')">Error toast</Button>
          </div>
        </Panel>

        <Panel title="Skeletons">
          <div class="space-y-3">
            <Skeleton class="h-5 w-40" />
            <Skeleton class="h-28 w-full rounded-2xl" />
            <div class="flex gap-3"><Skeleton class="h-4 flex-1" /><Skeleton class="h-4 flex-1" /></div>
          </div>
        </Panel>

        <Panel title="Empty state" padding="p-2">
          <EmptyState title="No saved bills yet" description="Calculate a bill from the Energy page and save it to see it here.">
            <Button><Plus />Calculate a bill</Button>
          </EmptyState>
        </Panel>

        <Panel title="Error states">
          <ErrorState inline title="Couldn't load hourly data" message="LG didn't answer in time." />
          <ErrorState class="py-6" message="The server is waking up. This can take up to a minute." />
        </Panel>
      </div>

      <Panel title="Colour tokens">
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <div v-for="s in swatches" :key="s.name" class="space-y-1.5">
            <div :class="['h-12 rounded-xl ring-1 ring-inset ring-slate-200', s.class]" />
            <p class="font-mono text-xs text-slate-500">{{ s.name }}</p>
          </div>
        </div>
        <h3 class="mb-3 mt-6 text-sm font-semibold text-ink">Data series</h3>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div v-for="s in series" :key="s.name" class="space-y-1.5">
            <div :class="['h-12 rounded-xl', s.class]" />
            <p class="text-xs text-slate-600">{{ s.label }}</p>
          </div>
        </div>
      </Panel>

      <Panel title="Typography">
        <div class="space-y-2">
          <p class="text-2xl font-semibold tracking-tight text-ink">Page title · text-2xl semibold</p>
          <p class="text-base font-semibold text-ink">Section title · text-base semibold</p>
          <p class="text-sm text-slate-600">Body · text-sm slate-600. The quick brown fox jumps over the lazy dog.</p>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Label · xs uppercase</p>
          <Figure value="1,284.60" unit="₱" unit-first class="text-5xl font-semibold" />
        </div>
      </Panel>

      <!-- Phase 4: dashboard + energy -->
      <section aria-label="Dashboard pieces" class="grid gap-5 lg:grid-cols-3">
        <StatusHero class="lg:col-span-2" :device="sampleDevice" :state="sampleState" :pill="{ status: 'running', label: 'Running' }" :updated-at="Date.now() - 90_000" />
        <ShortcutTile to="/_ui" label="This month so far" :icon="CalendarRange" tone="energy" value="48.20" unit="kWh" caption="9 active days · avg 5.36 kWh/day">
          <SparkBars :values="[1, 3, 2, null, 5, 4, 2, 0, 3]" class="h-8 w-full" />
        </ShortcutTile>
      </section>

      <section aria-label="Date fields" class="flex flex-wrap items-center gap-3">
        <DayField v-model="sampleDayPick" />
        <DayRangeField v-model="sampleRange" />
        <MonthRangeField v-model="sampleMonths" />
      </section>

      <Panel title="Bill receipt" description="Fixed light card, also the downloaded image">
        <template #actions><Button size="sm" @click="calcOpen = true">Open calculator</Button></template>
        <div id="sample-receipt" class="flex justify-center"><BillReceipt :bill="sampleBill" /></div>
        <BillCalculatorDialog v-model:open="calcOpen" :stats="{ total: '48.20', average: '2.41', daysActive: 20, maxDayKwh: '4.77' }" date-range="2026/11/01 – 2026/11/30" />
      </Panel>

      <Panel title="Hourly view" description="Saved data with recorder estimates and a notice">
        <HourlyView :day="sampleDay" />
      </Panel>

      <Panel title="Daily chart" :description="picked ? `Selected: ${picked}` : 'Selectable bars'">
        <BarChart :bars="sampleDays" selectable aria-label="Sample daily energy" @select="(b) => (picked = b.title)" />
        <UsageTable class="mt-4" :rows="sampleDays.slice(0, 6).map((b) => ({ ...b, label: b.title }))" caption="Sample" selectable period-label="Day" @select="(r) => (picked = r.title)" />
      </Panel>

      <!-- Phase 6: AI Insights -->
      <section aria-label="AI Insights pieces" class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div class="panel flex h-[34rem] flex-col overflow-hidden p-0">
          <div class="flex items-center gap-2 border-b border-slate-100 px-4 py-2">
            <span class="text-xs text-slate-500">CopilotKit chat (no runtime here: it logs connection errors)</span>
            <Button v-if="!chatShown" size="sm" variant="outline" class="ml-auto" @click="chatShown = true">Show chat</Button>
            <Button v-else size="sm" variant="outline" class="ml-auto" @click="sampleChat?.loadHistory(sampleMessages)">Load sample chat</Button>
          </div>
          <CopilotChatMount v-if="chatShown" ref="sampleChat" api-key="preview" model="gemini-flash-latest" runtime-url="http://localhost:9/none" />
        </div>
        <div class="flex flex-col gap-6">
          <Panel title="What the AI sees" padding="p-5">
            <InsightsContext device-name="Bedroom Aircon" period="Dec 1, 2026 – Dec 10, 2026" :weather="{ location: 'Tarlac City', temperature: 31.4, humidity: 68, description: 'Partly cloudy' }" :stats="{ total: '48.20', average: '5.36', daysActive: 9, maxDayKwh: '7.81' }" />
          </Panel>
          <Panel title="Chats" padding="p-3 pt-5 [&>header]:px-2">
            <ChatHistory loaded :sessions="sampleSessions" active-id="b" />
          </Panel>
        </div>
      </section>
    </main>

    <Dialog v-model:open="dialogOpen" title="Calculate electricity bill" description="Nov 5 – Dec 4, 2026 · 30 days">
      <div class="space-y-4">
        <Input label="Household bill amount (₱)" type="number" placeholder="3,450.00" required />
        <Input label="Household kWh used" type="number" placeholder="286" required hint="From your Meralco bill" />
      </div>
      <template #footer>
        <Button variant="ghost" @click="dialogOpen = false">Cancel</Button>
        <Button :loading="busy" @click="fakeSave">Calculate &amp; save</Button>
      </template>
    </Dialog>

    <Sheet v-model:open="sheetOpen" :side="sheetSide" :title="sheetSide === 'bottom' ? 'More' : sheetSide === 'left' ? 'Menu' : 'Chat history'">
      <div class="space-y-3 p-5">
        <p class="text-sm text-slate-500">Sheet content for the <b>{{ sheetSide }}</b> side.</p>
        <div class="flex items-center justify-between rounded-2xl bg-slate-50 p-3">
          <span class="text-sm font-medium">Theme</span>
          <ThemeToggle :icon-only="false" />
        </div>
      </div>
    </Sheet>
  </div>
</template>
