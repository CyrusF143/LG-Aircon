<script setup>
import { computed, nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useStorage } from '@vueuse/core'
import { Calculator, Coins, Download, FileSpreadsheet, LayoutGrid, List, ReceiptText, Sigma, Trash2, Zap } from 'lucide-vue-next'
import { useBills } from 'src/composables/useBills'
import { usePageRefresh } from 'src/composables/usePageRefresh'
import { toast } from 'src/composables/useToast'
import { billsCsv, rangeStart } from 'src/lib/bills'
import { downloadElementPng, downloadText, rangeFileName } from 'src/lib/download'
import { fmtDate, fmtDateRange, fmtDateTime, fmtNumber, fmtPeso } from 'src/lib/format'
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  Panel,
  SegmentedControl,
  Skeleton,
  StatTile,
} from 'src/components/ui'
import BarChart from 'src/components/charts/BarChart.vue'
import BillReceipt from 'src/components/billing/BillReceipt.vue'

/**
 * Saved bills: totals, cost per bill, and each record with image download,
 * CSV export and delete. New bills are calculated from a range on Energy.
 */
const { bills, totals, loaded, error, loading, refresh, remove } = useBills()
const { markUpdated } = usePageRefresh(async () => {
  await refresh()
  markUpdated()
})

const layout = useStorage('aircon-bills-layout', 'list')
const layoutOptions = [
  { value: 'list', label: 'List', icon: List },
  { value: 'cards', label: 'Cards', icon: LayoutGrid },
]

const num = (v) => (typeof v === 'number' ? v : parseFloat(v))
const newBillLink = { path: '/energy', query: { view: 'daily' } }

// Oldest → newest for the chart.
const bars = computed(() =>
  [...bills.value]
    .map((b) => ({ b, start: rangeStart(b.dateRange) || new Date(b.savedAt) }))
    .sort((x, y) => x.start - y.start)
    .map(({ b, start }) => ({
      key: b.id,
      label: start.toLocaleDateString('en-PH', { month: 'short', day: start.getDate() === 1 ? undefined : 'numeric' }),
      value: num(b.calculatedBill) || 0,
      title: fmtDateRange(b.dateRange),
      lines: [`${fmtNumber(num(b.deviceTotalKwh), 2)} kWh at ${fmtPeso(num(b.ratePerKwh))}/kWh`],
    })),
)

// ---- Export ----
function exportCsv() {
  downloadText(billsCsv(bills.value, fmtDateTime), `aircon-bills-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv')
}

const exporting = ref(null) // bill being rendered off-screen
const exportBox = ref(null)
async function downloadImage(bill) {
  exporting.value = bill
  await nextTick()
  try {
    await downloadElementPng(exportBox.value.firstElementChild, `aircon-bill-${rangeFileName(bill.dateRange)}.png`)
  } catch (err) {
    toast.error(`Couldn't create the image`, err.message)
  } finally {
    exporting.value = null
  }
}

// ---- Delete ----
const toDelete = ref(null)
const deleting = ref(false)
const confirmOpen = computed({
  get: () => !!toDelete.value,
  set: (v) => {
    if (!v && !deleting.value) toDelete.value = null
  },
})
async function confirmDelete() {
  deleting.value = true
  try {
    await remove(toDelete.value.id)
    toast.success('Bill deleted')
    toDelete.value = null
  } catch (err) {
    toast.error(`Couldn't delete the bill`, err.message)
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader title="Billing" subtitle="Your aircon's share of each electricity bill.">
      <template #actions>
        <Button variant="outline" :disabled="!bills.length" @click="exportCsv"><FileSpreadsheet />Export CSV</Button>
        <Button :as="RouterLink" :to="newBillLink"><Calculator />New bill</Button>
      </template>
    </PageHeader>

    <!-- Loading -->
    <template v-if="!loaded && !error">
      <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-busy="true">
        <StatTile v-for="l in ['Total', 'Bills', 'Average', 'Rate']" :key="l" :label="l" loading />
      </div>
      <Skeleton class="h-72 w-full rounded-3xl" />
    </template>

    <!-- Error -->
    <div v-else-if="error && !loaded" class="panel p-2">
      <ErrorState title="Couldn't load your bills" :message="error.message" :retrying="loading" @retry="refresh" />
    </div>

    <!-- Empty -->
    <div v-else-if="!bills.length" class="panel p-2">
      <EmptyState
        :icon="ReceiptText"
        title="No bills saved yet"
        description="Pick the period your electricity bill covers in Energy, then use Calculate bill."
      >
        <Button :as="RouterLink" :to="newBillLink"><Calculator />Calculate your first bill</Button>
      </EmptyState>
    </div>

    <template v-else>
      <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Total aircon cost" :icon="Sigma" tone="cost" :value="fmtNumber(totals.total, 2)" unit="₱" unit-first :caption="`Across ${totals.count} ${totals.count === 1 ? 'bill' : 'bills'}`" />
        <StatTile label="Average per bill" :icon="Coins" tone="brand" :value="fmtNumber(totals.average, 2)" unit="₱" unit-first caption="Aircon share per period" />
        <StatTile label="Aircon energy" :icon="Zap" tone="energy" :value="fmtNumber(totals.kwh, 2)" unit="kWh" caption="In saved bills" />
        <StatTile
          label="Average rate"
          :icon="ReceiptText"
          tone="temp"
          :value="totals.avgRate == null ? '—' : fmtNumber(totals.avgRate, 2)"
          :unit="totals.avgRate == null ? '' : '₱'"
          unit-first
          caption="Per kWh, from your bills"
        />
      </div>

      <Panel v-if="bars.length > 1" title="Cost per bill" description="Aircon share, oldest to newest">
        <BarChart :bars="bars" unit="₱" :height="240" aria-label="Aircon cost per bill" />
      </Panel>

      <Panel title="Saved bills" :description="`${totals.count} ${totals.count === 1 ? 'bill' : 'bills'}, newest first`">
        <template #actions>
          <SegmentedControl v-model="layout" :options="layoutOptions" label="Layout" icon-only size="sm" />
        </template>

        <!-- List -->
        <div v-if="layout === 'list'" class="-mx-5 overflow-x-auto sm:-mx-6">
          <table class="w-full min-w-[560px] border-collapse text-sm">
            <caption class="sr-only">Saved bills</caption>
            <thead>
              <tr class="text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <th scope="col" class="px-5 py-2.5 font-medium sm:px-6">Period</th>
                <th scope="col" class="px-2 py-2.5 text-right font-medium">Aircon kWh</th>
                <th scope="col" class="px-2 py-2.5 text-right font-medium">Rate</th>
                <th scope="col" class="px-2 py-2.5 text-right font-medium">Cost</th>
                <th scope="col" class="px-5 py-2.5 text-right font-medium sm:px-6"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in bills" :key="b.id" class="border-t border-slate-100">
                <th scope="row" class="px-5 py-3 text-left font-normal sm:px-6">
                  <span class="block font-medium text-ink">{{ fmtDateRange(b.dateRange) }}</span>
                  <span class="block text-xs text-slate-500">Saved {{ fmtDate(new Date(b.savedAt)) }}</span>
                </th>
                <td class="whitespace-nowrap px-2 py-3 text-right tabular-nums text-slate-600">{{ fmtNumber(num(b.deviceTotalKwh), 2) }}</td>
                <td class="whitespace-nowrap px-2 py-3 text-right tabular-nums text-slate-600">{{ fmtPeso(num(b.ratePerKwh)) }}</td>
                <td class="whitespace-nowrap px-2 py-3 text-right font-semibold tabular-nums text-ink">{{ fmtPeso(num(b.calculatedBill)) }}</td>
                <td class="whitespace-nowrap px-5 py-3 text-right sm:px-6">
                  <IconButton label="Download image" size="icon-sm" :loading="exporting?.id === b.id" @click="downloadImage(b)"><Download /></IconButton>
                  <IconButton label="Delete bill" size="icon-sm" class="hover:bg-red-50 hover:text-red-600" @click="toDelete = b"><Trash2 /></IconButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Cards -->
        <ul v-else class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <li v-for="b in bills" :key="b.id" class="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-100">
            <div>
              <p class="text-sm font-medium text-ink">{{ fmtDateRange(b.dateRange) }}</p>
              <p class="text-xs text-slate-500">Saved {{ fmtDateTime(b.savedAt) }}</p>
            </div>
            <p class="text-3xl font-semibold tracking-tight text-cost tabular-nums">{{ fmtPeso(num(b.calculatedBill)) }}</p>
            <dl class="grid grid-cols-3 gap-2 text-xs">
              <div><dt class="text-slate-500">Aircon</dt><dd class="font-medium text-ink tabular-nums">{{ fmtNumber(num(b.deviceTotalKwh), 2) }} kWh</dd></div>
              <div><dt class="text-slate-500">Rate</dt><dd class="font-medium text-ink tabular-nums">{{ fmtPeso(num(b.ratePerKwh)) }}</dd></div>
              <div><dt class="text-slate-500">Active days</dt><dd class="font-medium text-ink tabular-nums">{{ b.daysActive ?? '—' }}</dd></div>
            </dl>
            <div class="mt-auto flex justify-end gap-1 border-t border-slate-200/70 pt-2">
              <Button variant="ghost" size="sm" :loading="exporting?.id === b.id" @click="downloadImage(b)"><Download />Image</Button>
              <Button variant="ghost" size="sm" class="text-red-600 hover:bg-red-50 hover:text-red-700" @click="toDelete = b"><Trash2 />Delete</Button>
            </div>
          </li>
        </ul>
      </Panel>
    </template>

    <!-- Off-screen copy for image export -->
    <div v-if="exporting" ref="exportBox" class="pointer-events-none fixed -left-[10000px] top-0" aria-hidden="true">
      <BillReceipt :bill="exporting" />
    </div>

    <Dialog v-model:open="confirmOpen" title="Delete this bill?" :description="toDelete ? fmtDateRange(toDelete.dateRange) : ''">
      <p class="text-sm text-slate-600">
        The saved record ({{ toDelete ? fmtPeso(num(toDelete.calculatedBill)) : '' }}) is removed for good. Your energy data isn't affected.
      </p>
      <template #footer>
        <Button variant="ghost" :disabled="deleting" @click="confirmOpen = false">Cancel</Button>
        <Button variant="destructive" :loading="deleting" @click="confirmDelete"><Trash2 />Delete</Button>
      </template>
    </Dialog>
  </div>
</template>
