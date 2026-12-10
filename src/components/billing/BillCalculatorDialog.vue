<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Download, Save } from 'lucide-vue-next'
import { billRecord, computeBill } from 'src/lib/bills'
import { downloadElementPng, rangeFileName } from 'src/lib/download'
import { fmtDateRange, fmtNumber, fmtPercent } from 'src/lib/format'
import { saveBill } from 'src/composables/useBills'
import { toast } from 'src/composables/useToast'
import { Button, Dialog, Input } from 'src/components/ui'
import BillReceipt from './BillReceipt.vue'

/**
 * Two steps: 1) the household bill (amount + kWh), 2) the aircon's share, with
 * Save and Save & download image. `stats` is billStats() of the chosen range,
 * `dateRange` its stored text ("YYYY/MM/DD – YYYY/MM/DD").
 */
const open = defineModel('open', { type: Boolean, default: false })
const props = defineProps({
  stats: { type: Object, required: true },
  dateRange: { type: String, required: true },
})
const emit = defineEmits(['saved'])

const step = ref('form') // form | result
const amountDue = ref('')
const householdKwh = ref('')
const touched = ref(false)
const busy = ref('') // save | image
const receipt = ref(null)

// Fresh form each time it opens.
watch(open, (o) => {
  if (o) {
    step.value = 'form'
    amountDue.value = ''
    householdKwh.value = ''
    touched.value = false
  }
})

const amountError = computed(() => (touched.value && !(parseFloat(amountDue.value) > 0) ? 'Enter the amount due on your bill' : ''))
const kwhError = computed(() => (touched.value && !(parseFloat(householdKwh.value) > 0) ? 'Enter the kWh on your bill' : ''))
const result = computed(() =>
  computeBill({ amountDue: amountDue.value, householdKwh: householdKwh.value, deviceKwh: props.stats.total }),
)
const record = computed(() =>
  result.value
    ? billRecord({ dateRange: props.dateRange, amountDue: amountDue.value, householdKwh: householdKwh.value, stats: props.stats, result: result.value })
    : null,
)

function calculate() {
  touched.value = true
  if (result.value) step.value = 'result'
}

async function save(withImage) {
  busy.value = withImage ? 'image' : 'save'
  try {
    if (withImage) await downloadElementPng(receipt.value.firstElementChild, `aircon-bill-${rangeFileName(props.dateRange)}.png`)
    await saveBill(record.value)
    toast.success('Bill saved', withImage ? 'The image is in your downloads.' : 'Find it in Billing.')
    emit('saved')
    open.value = false
  } catch (err) {
    toast.error(`Couldn't save the bill`, err.message)
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <Dialog
    v-model:open="open"
    :title="step === 'form' ? 'Calculate your aircon bill' : `Your aircon's share`"
    :description="fmtDateRange(dateRange)"
  >
    <!-- 1. Household bill -->
    <form v-if="step === 'form'" id="bill-form" class="space-y-4" novalidate @submit.prevent="calculate">
      <p class="rounded-2xl bg-sky-50 px-3.5 py-3 text-sm text-sky-900 ring-1 ring-inset ring-sky-100">
        Your aircon used <b>{{ fmtNumber(parseFloat(stats.total), 2) }} kWh</b> in this period. Enter the totals from
        your electricity bill to price it.
      </p>
      <Input
        v-model="amountDue"
        label="Total amount due"
        type="number"
        inputmode="decimal"
        min="0"
        step="0.01"
        placeholder="3,450.00"
        required
        :error="amountError"
      >
        <template #leading><span class="text-sm font-medium">₱</span></template>
      </Input>
      <Input
        v-model="householdKwh"
        label="Total kWh used"
        type="number"
        inputmode="decimal"
        min="0"
        step="0.01"
        placeholder="286"
        required
        hint="The household total, on the same bill"
        :error="kwhError"
      >
        <template #trailing><span class="pr-1 text-sm text-slate-500">kWh</span></template>
      </Input>
    </form>

    <!-- 2. Result -->
    <div v-else-if="record" class="space-y-4">
      <div ref="receipt" class="flex justify-center"><BillReceipt :bill="{ ...record, savedAt: null }" /></div>
      <p class="text-center text-xs text-slate-500">
        The aircon used {{ fmtPercent(result.share * 100) }} of the household's kWh.
      </p>
    </div>

    <template #footer>
      <template v-if="step === 'form'">
        <Button variant="ghost" @click="open = false">Cancel</Button>
        <Button type="submit" form="bill-form">Calculate</Button>
      </template>
      <template v-else>
        <Button variant="ghost" class="mr-auto" :disabled="!!busy" @click="step = 'form'"><ArrowLeft />Edit</Button>
        <Button variant="outline" :loading="busy === 'image'" :disabled="!!busy" @click="save(true)">
          <Download />Save &amp; download
        </Button>
        <Button :loading="busy === 'save'" :disabled="!!busy" @click="save(false)"><Save />Save</Button>
      </template>
    </template>
  </Dialog>
</template>
