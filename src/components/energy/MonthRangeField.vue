<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { LOCALE } from 'src/lib/format'
import {
  MAX_MONTHS,
  addMonths,
  isoMonth,
  monthsBetween,
  parseKey,
  shiftMonthRange,
  startOfMonth,
} from 'src/lib/energy'
import { cn } from 'src/lib/utils'
import { cal } from './calendar'
import PickerShell from './PickerShell.vue'

/**
 * A range of months up to this month (at most 24).
 * v-model: { from: "YYYY-MM", to: "YYYY-MM" }. Click a start month, then an end month.
 */
const model = defineModel({ type: Object, required: true })

const open = ref(false)
const thisMonth = startOfMonth(new Date())
const from = computed(() => parseKey(model.value.from) || thisMonth)
const to = computed(() => parseKey(model.value.to) || thisMonth)

const short = new Intl.DateTimeFormat(LOCALE, { month: 'short', year: 'numeric' })
const text = computed(() =>
  +from.value === +to.value ? short.format(from.value) : short.formatRange(from.value, to.value),
)

// Picker state
const year = ref(thisMonth.getFullYear())
const start = ref(null) // after the first click
const hover = ref(null)
watch(open, (o) => {
  if (o) {
    year.value = to.value.getFullYear()
    start.value = null
    hover.value = null
  }
})

const monthNames = Array.from({ length: 12 }, (_, m) =>
  new Date(2000, m, 1).toLocaleDateString(LOCALE, { month: 'short' }),
)
const cells = computed(() =>
  monthNames.map((name, m) => {
    const d = new Date(year.value, m, 1)
    const [a, b] = start.value
      ? [start.value, hover.value || start.value].sort((x, y) => x - y)
      : [from.value, to.value]
    const span = start.value ? Math.abs(monthsBetween(start.value, d)) + 1 : 0
    return {
      d,
      name,
      label: d.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }),
      disabled: d > thisMonth || span > MAX_MONTHS,
      edge: +d === +a || +d === +b,
      inside: d > a && d < b,
      current: +d === +thisMonth,
    }
  }),
)

function pick(d) {
  if (!start.value) {
    start.value = d
    return
  }
  const [a, b] = [start.value, d].sort((x, y) => x - y)
  apply(a, b)
}
function apply(a, b) {
  model.value = { from: isoMonth(a), to: isoMonth(b) }
  open.value = false
}

const presets = computed(() => [
  { label: 'This month', from: thisMonth, to: thisMonth },
  { label: 'Last 6 months', from: addMonths(thisMonth, -5), to: thisMonth },
  { label: 'Last 12 months', from: addMonths(thisMonth, -11), to: thisMonth },
  { label: 'This year', from: new Date(thisMonth.getFullYear(), 0, 1), to: thisMonth },
])
const isPreset = (p) => +p.from === +from.value && +p.to === +to.value

const prev = computed(() => shiftMonthRange({ from: from.value, to: to.value }, -1, thisMonth))
const next = computed(() => shiftMonthRange({ from: from.value, to: to.value }, 1, thisMonth))
</script>

<template>
  <PickerShell
    v-model:open="open"
    label="Months"
    :text="text"
    prev-label="Previous period"
    next-label="Next period"
    :can-next="!!next"
    @prev="prev && apply(prev.from, prev.to)"
    @next="next && apply(next.from, next.to)"
  >
    <div class="flex gap-3 max-sm:flex-col">
      <div class="flex gap-1 max-sm:flex-wrap sm:flex-col sm:border-r sm:border-slate-100 sm:pr-3">
        <button
          v-for="p in presets"
          :key="p.label"
          type="button"
          :class="cal.preset"
          :aria-pressed="isPreset(p)"
          @click="apply(p.from, p.to)"
        >
          {{ p.label }}
        </button>
      </div>
      <div class="w-64 max-w-full">
        <div :class="cal.header">
          <button type="button" :class="cal.nav" aria-label="Previous year" @click="year--">
            <ChevronLeft />
          </button>
          <span :class="cal.heading" aria-live="polite">{{ year }}</span>
          <button
            type="button"
            :class="cal.nav"
            aria-label="Next year"
            :disabled="year >= thisMonth.getFullYear()"
            @click="year++"
          >
            <ChevronRight />
          </button>
        </div>
        <div class="grid grid-cols-3 gap-1" @mouseleave="hover = null">
          <button
            v-for="c in cells"
            :key="c.name"
            type="button"
            :disabled="c.disabled"
            :aria-label="c.label"
            :aria-pressed="c.edge || c.inside"
            :class="
              cn(
                'focus-ring h-10 cursor-pointer rounded-lg text-sm text-ink transition hover:bg-slate-100 disabled:pointer-events-none disabled:text-slate-300',
                c.current && 'font-semibold text-blue-600',
                c.inside && 'bg-sky-100',
                c.edge && 'bg-brand text-brand-foreground hover:bg-brand/90',
              )
            "
            @mouseenter="hover = start ? c.d : null"
            @focus="hover = start ? c.d : null"
            @click="pick(c.d)"
          >
            {{ c.name }}
          </button>
        </div>
        <p class="mt-2 text-center text-[11px] text-slate-500">
          {{ start ? 'Now pick the end month' : `Pick a start and end month · up to ${MAX_MONTHS}` }}
        </p>
      </div>
    </div>
  </PickerShell>
</template>
