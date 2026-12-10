<template>
  <q-page :style-fn="pageStyle" :class="{ 'bills-page--fill': fill }">
    <div class="app-container page-stack bills-stack fade-up">
      <PageHeader title="Billing" subtitle="Your aircon's share of each electricity bill.">
        <template #actions>
          <q-btn v-if="bills.length" outline no-caps color="primary" icon="download" label="Export CSV" @click="downloadCSV" />
          <q-btn unelevated no-caps color="primary" icon="calculate" label="New bill" :to="newBillLink" />
        </template>
      </PageHeader>

      <!-- Loading -->
      <template v-if="loading">
        <div class="tile-grid">
          <StatTile v-for="i in 4" :key="i" label=" " loading />
        </div>
        <div class="app-panel q-pa-lg"><q-skeleton type="rect" height="220px" /></div>
      </template>

      <!-- Empty -->
      <AppPanel v-else-if="bills.length === 0" padding="none">
        <EmptyState
          icon="receipt_long"
          tone="cost"
          title="No saved bills yet"
          text="Pick the period your electricity bill covers in Energy, then use Calculate bill."
        >
          <q-btn unelevated no-caps color="primary" icon="calculate" label="Calculate your first bill" :to="newBillLink" />
        </EmptyState>
      </AppPanel>

      <template v-else>
        <!-- Summary -->
        <div class="tile-grid">
          <StatTile label="Total AC cost" icon="payments" tone="cost" :value="`₱${totalBill}`" :caption="`Across ${bills.length} bill${bills.length > 1 ? 's' : ''}`" />
          <StatTile label="Average per bill" icon="functions" tone="cost" :value="`₱${averageBill}`" caption="AC share of each bill" />
          <StatTile label="AC energy" icon="bolt" tone="energy" :value="totalKwh" unit="kWh" caption="Total on saved bills" />
          <StatTile label="Average rate" icon="sell" tone="peak" :value="`₱${averageRate}`" unit="/kWh" caption="From your electric bills" />
        </div>

        <div ref="mainEl" class="bills-main" :class="{ 'bills-main--side': sideBySide }" :style="fill ? { minHeight: `${mainMin}px` } : null">
        <!-- Trend -->
        <AppPanel title="Cost per bill" caption="Oldest to newest" icon="bar_chart" tone="cost">
          <BarChart
            :bars="chartBars"
            unit="₱"
            :height="chartHeight"
            :decimals="0"
            aria-label="AC electricity cost per saved bill"
            style="--bar-color: var(--tone-cost)"
          >
            <template #tooltip="{ bar }">
              <div class="bc-tt-title">{{ formatDateRange(bar.meta.dateRange) }}</div>
              <div class="bc-tt-value">₱{{ money(bar.value) }}</div>
              <div class="bc-tt-sub">{{ bar.meta.deviceTotalKwh }} kWh · ₱{{ bar.meta.ratePerKwh }}/kWh</div>
            </template>
          </BarChart>
        </AppPanel>

        <!-- Records -->
        <AppPanel title="Saved bills" :caption="`${bills.length} record${bills.length > 1 ? 's' : ''}`" icon="folder_open" tone="neutral" class="bills-records">
          <template #actions>
            <SegmentedControl
              v-if="$q.screen.gt.xs"
              v-model="viewMode"
              label="View"
              :options="[
                { label: 'Table', value: 'table', icon: 'table_rows' },
                { label: 'Cards', value: 'card', icon: 'grid_view' },
              ]"
            />
          </template>

          <!-- Table -->
          <div v-if="view === 'table'" class="bill-table-wrap">
            <table class="bill-table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th class="num">AC used</th>
                  <th class="num">Days</th>
                  <th class="num">Rate</th>
                  <th class="num">AC cost</th>
                  <th class="hide-md">Saved</th>
                  <th><span class="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="bill in bills" :key="bill.id">
                  <td class="period">{{ formatDateRange(bill.dateRange) }}</td>
                  <td class="num">{{ bill.deviceTotalKwh }} <small>kWh</small></td>
                  <td class="num">{{ bill.daysActive }}</td>
                  <td class="num">₱{{ money(bill.ratePerKwh) }}</td>
                  <td class="num cost">₱{{ money(bill.calculatedBill) }}</td>
                  <td class="hide-md saved">{{ formatSavedAt(bill.savedAt) }}</td>
                  <td class="actions">
                    <q-btn flat round dense icon="image" class="text-muted" :aria-label="`Download image for ${formatDateRange(bill.dateRange)}`" :loading="downloadingId === bill.id" @click="downloadCardImage(bill)">
                      <q-tooltip>Download as image</q-tooltip>
                    </q-btn>
                    <q-btn flat round dense icon="delete" class="text-muted" :aria-label="`Delete ${formatDateRange(bill.dateRange)}`" @click="confirmDelete(bill)">
                      <q-tooltip>Delete</q-tooltip>
                    </q-btn>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Cards -->
          <div v-else class="bill-grid">
            <BillCard
              v-for="bill in bills"
              :key="bill.id"
              :bill="bill"
              :period="formatDateRange(bill.dateRange)"
              :saved-at="formatSavedAt(bill.savedAt)"
            >
              <template #actions>
                <q-btn flat dense no-caps icon="image" label="Image" color="primary" :loading="downloadingId === bill.id" @click="downloadCardImage(bill)" />
                <q-btn flat dense no-caps icon="delete" label="Delete" color="negative" @click="confirmDelete(bill)" />
              </template>
            </BillCard>
          </div>
        </AppPanel>
        </div>
      </template>
    </div>

    <!-- Delete confirm -->
    <q-dialog v-model="showDeleteDialog">
      <DialogShell title="Delete this bill?" :subtitle="formatDateRange(billToDelete?.dateRange)" icon="delete" tone="negative" width="400px">
        <p class="q-mb-none text-muted">The saved record is removed from your bill history. This can't be undone.</p>
        <template #actions>
          <q-btn v-close-popup flat label="Cancel" class="text-muted" />
          <q-btn unelevated label="Delete" color="negative" :loading="deleting" @click="deleteBill" />
        </template>
      </DialogShell>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, onBeforeUnmount } from 'vue';
import html2canvas from 'html2canvas';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { auth, firestore } from 'src/boot/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, getDocs, deleteDoc, doc, query, orderBy } from 'firebase/firestore';
import { useAuthStore } from 'src/stores/authStore';
import { useDeviceStore } from 'src/stores/deviceStore';
import PageHeader from 'src/components/ui/PageHeader.vue';
import AppPanel from 'src/components/ui/AppPanel.vue';
import StatTile from 'src/components/ui/StatTile.vue';
import EmptyState from 'src/components/ui/EmptyState.vue';
import SegmentedControl from 'src/components/ui/SegmentedControl.vue';
import DialogShell from 'src/components/ui/DialogShell.vue';
import BarChart from 'src/components/charts/BarChart.vue';
import BillCard from 'src/components/BillCard.vue';

const router = useRouter();
const $q = useQuasar();

// Tablet / desktop: the page is exactly the window height and the saved bills
// list scrolls inside its panel, so the page itself never scrolls. Wide screens
// put the chart beside the list; narrower ones stack them (chart ≈ a third). Phones scroll the page as before.
const fill = computed(() => $q.screen.gt.xs && $q.screen.height >= 560);
// The page is at least the window height; the chart and records share what
// is left. On short windows it grows (and scrolls) so the records still show
// a header and about 3 rows.
const pageStyle = (offset, height) => ({ minHeight: `${height - offset}px` });

const mainEl = ref(null);
const mainHeight = ref(0);
let observer = null;
watch(mainEl, (el) => {
  observer?.disconnect();
  if (!el) return;
  observer = new ResizeObserver(([entry]) => (mainHeight.value = Math.round(entry.contentRect.height)));
  observer.observe(el);
});
onBeforeUnmount(() => observer?.disconnect());
// 96 px: the chart panel's title row and padding.
// Wide screens: chart and list side by side, both full height.
const sideBySide = computed(() => fill.value && $q.screen.width >= 1200);
// Records panel: padding + title + table header + 3 rows. Stacked, the
// chart panel (at its smallest, 120px chart) sits above it.
const RECORDS_MIN = 320;
const mainMin = computed(() => (sideBySide.value ? RECORDS_MIN : 120 + 96 + 20 + RECORDS_MIN));
const chartHeight = computed(() => {
  if (!fill.value || !mainHeight.value) return 240;
  if (sideBySide.value) return Math.max(180, mainHeight.value - 96);
  return Math.round(Math.min(220, Math.max(120, mainHeight.value * 0.32 - 96)));
});
const authStore = useAuthStore();
const deviceStore = useDeviceStore();

const bills = ref([]);
const loading = ref(true);
const viewMode = ref('table');
const view = computed(() => ($q.screen.lt.sm ? 'card' : viewMode.value));
const showDeleteDialog = ref(false);
const billToDelete = ref(null);
const deleting = ref(false);
const downloadingId = ref(null);
let currentUid = null;
let unsubscribeAuth = null;

// New bills are calculated from a range on Energy.
const newBillLink = deviceStore.selectedDevice ? { path: '/energy', query: { view: 'daily' } } : '/devices';

const money = (v) => Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const totalBill = computed(() => money(bills.value.reduce((sum, b) => sum + (b.calculatedBill || 0), 0)));
const averageBill = computed(() =>
  money(bills.value.length ? bills.value.reduce((s, b) => s + (b.calculatedBill || 0), 0) / bills.value.length : 0)
);
const totalKwh = computed(() =>
  bills.value.reduce((s, b) => s + (Number(b.deviceTotalKwh) || 0), 0).toLocaleString(undefined, { maximumFractionDigits: 1 })
);
const averageRate = computed(() => {
  const rated = bills.value.filter((b) => b.ratePerKwh > 0);
  return rated.length ? (rated.reduce((s, b) => s + Number(b.ratePerKwh), 0) / rated.length).toFixed(2) : '0.00';
});

// Chart — oldest to newest
const shortStart = (range) => {
  const start = range?.split('–')[0]?.trim() || '';
  const seg = start.split('/').map(Number);
  if (seg.length === 3) return new Date(seg[0], seg[1] - 1, seg[2]).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
  if (seg.length === 2) return new Date(seg[0], seg[1] - 1, 1).toLocaleDateString('en-PH', { month: 'short', year: '2-digit' });
  return start;
};
const chartBars = computed(() =>
  [...bills.value].reverse().map((b) => ({
    key: b.id,
    label: shortStart(b.dateRange),
    value: b.calculatedBill || 0,
    ariaLabel: `${formatDateRange(b.dateRange)}: ₱${money(b.calculatedBill)}`,
    meta: b,
  }))
);

const downloadCardImage = async (bill) => {
  downloadingId.value = bill.id;
  const el = document.createElement('div');
  el.style.cssText = "position:fixed;left:-9999px;top:0;width:380px;font-family:'Inter Variable',Inter,'Segoe UI',sans-serif;border-radius:20px;border:1px solid #e3eaf5;background:#ffffff;overflow:hidden;padding:20px;color:#0b1f4b";

  const fact = (label, value) => `
    <div style="background:#f6f9fe;padding:10px 12px">
      <div style="font-size:11px;color:#64748b;font-weight:600;margin-bottom:2px">${label}</div>
      <div style="font-size:15px;font-weight:700;color:#0b1f4b">${value}</div>
    </div>`;

  const share = bill.deviceTotalKwh > 0 && bill.householdTotalKwh > 0 ? Math.min(100, (bill.deviceTotalKwh / bill.householdTotalKwh) * 100) : null;

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px">
      <div>
        <div style="font-size:11px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#94a3b8">AC electricity cost</div>
        <div style="font-size:14px;font-weight:600;color:#0b1f4b;margin-top:4px">${formatDateRange(bill.dateRange)}</div>
      </div>
      <div style="font-size:11px;color:#94a3b8;text-align:right">${formatSavedAt(bill.savedAt)}</div>
    </div>
    <div style="font-size:40px;font-weight:800;color:#16a34a;line-height:1;letter-spacing:-1px;margin-bottom:16px">₱${money(bill.calculatedBill)}</div>
    ${share != null ? `
    <div style="display:flex;justify-content:space-between;font-size:12px;color:#64748b;margin-bottom:6px"><span>AC share of household use</span><b style="color:#0b1f4b">${share.toFixed(1)}%</b></div>
    <div style="height:8px;border-radius:999px;background:#eef3fb;overflow:hidden;margin-bottom:16px"><div style="height:100%;width:${share}%;border-radius:999px;background:#2279dc"></div></div>` : ''}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:1px;background:#e3eaf5;border:1px solid #e3eaf5;border-radius:14px;overflow:hidden">
      ${fact('Rate', '₱' + money(bill.ratePerKwh) + '/kWh')}
      ${fact('AC used', bill.deviceTotalKwh + ' kWh')}
      ${fact('Household bill', '₱' + (bill.householdAmountDue?.toLocaleString() ?? '—'))}
      ${fact('Household use', (bill.householdTotalKwh?.toLocaleString() ?? '—') + ' kWh')}
      ${fact('Average / day', bill.avgKwhPerDay + ' kWh')}
      ${fact('Days active', bill.daysActive)}
    </div>
    <div style="margin-top:14px;font-size:11px;color:#94a3b8;text-align:center">LG Energy Monitor</div>`;

  document.body.appendChild(el);
  try {
    const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `bill-${bill.dateRange?.replace(/\//g, '-').replace(/\s/g, '') ?? bill.id}.png`;
    a.click();
  } catch (err) {
    $q.notify({ type: 'negative', message: `Failed to download image: ${err.message}`, icon: 'error' });
  } finally {
    document.body.removeChild(el);
    downloadingId.value = null;
  }
};

const downloadCSV = () => {
  const headers = ['Date Range', 'Saved At', 'AC Electricity Cost (₱)', 'Household Amount Due (₱)', 'Household Total kWh', 'Rate per kWh (₱)', 'Device Total kWh', 'Avg kWh/day', 'Days Active', 'Peak Day kWh'];
  const rows = bills.value.map(b => [
    b.dateRange,
    formatSavedAt(b.savedAt),
    b.calculatedBill?.toFixed(2),
    b.householdAmountDue,
    b.householdTotalKwh,
    b.ratePerKwh,
    b.deviceTotalKwh,
    b.avgKwhPerDay,
    b.daysActive,
    b.peakDayKwh
  ]);
  const csv = [headers, ...rows].map(r => r.map(v => `"${v ?? ''}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bill-history-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

const formatSavedAt = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

// Bills store dateRange as raw "YYYY/MM/DD – YYYY/MM/DD" (or "YYYY/MM – YYYY/MM"
// for monthly periods) — reformatted here for display only, so existing saved
// records get the nicer format too without needing a data migration.
const formatDateRange = (range) => {
  if (!range) return '';
  const formatPart = (part) => {
    const segments = part.split('/').map(Number);
    if (segments.length === 3) {
      const [y, m, d] = segments;
      return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (segments.length === 2) {
      const [y, m] = segments;
      return new Date(y, m - 1, 1).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' });
    }
    return part;
  };
  return range.split('–').map(part => formatPart(part.trim())).join(' – ');
};

const fetchBills = async () => {
  loading.value = true;
  try {
    const q = query(collection(firestore, 'users', currentUid, 'bills'), orderBy('savedAt', 'desc'));
    const snapshot = await getDocs(q);
    bills.value = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    $q.notify({ type: 'negative', message: `Failed to load bills: ${err.message}`, icon: 'error' });
  } finally {
    loading.value = false;
  }
};

const confirmDelete = (bill) => {
  billToDelete.value = bill;
  showDeleteDialog.value = true;
};

const deleteBill = async () => {
  deleting.value = true;
  try {
    await deleteDoc(doc(firestore, 'users', currentUid, 'bills', billToDelete.value.id));
    bills.value = bills.value.filter(b => b.id !== billToDelete.value.id);
    $q.notify({ type: 'positive', message: 'Record deleted', icon: 'delete' });
    showDeleteDialog.value = false;
  } catch (err) {
    $q.notify({ type: 'negative', message: `Failed to delete: ${err.message}`, icon: 'error' });
  } finally {
    deleting.value = false;
  }
};

onMounted(() => {
  unsubscribeAuth = onAuthStateChanged(auth, (user) => {
    if (!user) { router.replace('/login'); return; }
    authStore.setUser(user);
    currentUid = user.uid;
    fetchBills();
  });
});

onUnmounted(() => {
  if (unsubscribeAuth) unsubscribeAuth();
});
</script>

<style scoped>
.bills-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
@media (min-width: 600px) {
  .bills-main {
    gap: 20px;
  }
}
.bills-page--fill {
  display: flex;
  flex-direction: column;
}
.bills-page--fill .bills-stack {
  flex: 1 0 auto;
  padding-bottom: 24px;
}
.bills-page--fill .bills-main {
  flex: 1 1 0;
}
.bills-main--side {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
}
.bills-main--side > * {
  min-height: 0;
}
.bills-page--fill .bills-records {
  flex: 1;
  min-height: 0;
}
.bills-page--fill .bill-table-wrap,
.bills-page--fill .bill-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.bills-page--fill .bill-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--app-surface);
}
.bill-table-wrap {
  overflow-x: auto;
  margin: 0 -8px;
}
.bill-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}
.bill-table th {
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: var(--app-muted);
  padding: 8px 10px;
  border-bottom: 1px solid var(--app-border);
  white-space: nowrap;
}
.bill-table td {
  padding: 12px 10px;
  border-bottom: 1px solid var(--app-border);
  color: var(--app-ink);
  white-space: nowrap;
}
.bill-table tbody tr:last-child td {
  border-bottom: 0;
}
.bill-table tbody tr:hover td {
  background: var(--app-surface-2);
}
.bill-table .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.bill-table small {
  color: var(--app-muted);
}
.bill-table .period {
  font-weight: 600;
}
.bill-table .cost {
  font-weight: 700;
  color: var(--tone-cost);
}
.bill-table .saved {
  color: var(--app-faint);
  font-size: 12.5px;
}
.bill-table .actions {
  text-align: right;
  width: 1%;
}
@media (max-width: 1023px) {
  .hide-md {
    display: none;
  }
}
.bill-grid {
  display: grid;
  align-content: start;
  gap: 16px;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
