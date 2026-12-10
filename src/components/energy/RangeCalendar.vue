<template>
  <div class="cal" :class="{ 'cal--two': months === 2 }">
    <div class="cal-months">
      <div v-for="(m, mi) in shown" :key="m.key" class="cal-month">
        <div class="cal-caption">
          <q-btn
            v-if="mi === 0"
            flat
            round
            dense
            icon="chevron_left"
            class="cal-nav cal-nav--prev"
            aria-label="Previous month"
            :disable="!canPrev"
            @click="shift(-1)"
          />
          <span class="cal-title">{{ m.title }}</span>
          <q-btn
            v-if="mi === shown.length - 1"
            flat
            round
            dense
            icon="chevron_right"
            class="cal-nav cal-nav--next"
            aria-label="Next month"
            :disable="!canNext"
            @click="shift(1)"
          />
        </div>

        <div class="cal-weekdays" aria-hidden="true">
          <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
        </div>

        <div class="cal-grid" role="grid" :aria-label="m.title" @mouseleave="hover = null">
          <div v-for="(week, wi) in m.weeks" :key="wi" class="cal-week" role="row">
            <div
              v-for="d in week"
              :key="d.iso"
              role="gridcell"
              class="cal-cell"
              :class="cellClass(d)"
            >
              <button
                type="button"
                class="cal-day"
                :class="dayClass(d)"
                :disabled="isDisabled(d.iso)"
                :aria-label="d.label"
                :aria-pressed="!d.outside && isEnd(d.iso) ? 'true' : 'false'"
                @click="pick(d.iso)"
                @mouseenter="hover = d.iso"
                @focus="hover = d.iso"
              >
                {{ d.day }}
              </button>
              <span v-if="billed(d.iso)" class="cal-dot" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="billedRanges.length" class="cal-legend" aria-hidden="true">
      <span class="cal-legend-item"><span class="cal-legend-day">8<span class="cal-dot" /></span>Already in a bill</span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { addDays, addMonths, daysBetween, isoDay, isoMonth, parseKey, startOfMonth } from 'src/lib/energy'

/**
 * Month calendar for picking one day (`mode="single"`) or a day range
 * (`mode="range"`), styled after the Solar Monitor billing calendar: shaded
 * band across the range, solid start/end days, today highlighted, future days
 * disabled. Dates are "YYYY-MM-DD" strings. A range emits only once both ends
 * are picked. `billedRanges` ([{ from, to }]) puts a dot under saved-bill days.
 */
const props = defineProps({
  /** single: "YYYY-MM-DD"; range: { from, to } */
  modelValue: { type: [String, Object], default: null },
  mode: { type: String, default: 'range' },
  /** Last selectable day (default today). */
  max: { type: String, default: () => isoDay(new Date()) },
  /** Longest range, in days. */
  maxDays: { type: Number, default: 0 },
  /** Months side by side: 1 or 2. */
  months: { type: Number, default: 2 },
  billedRanges: { type: Array, default: () => [] },
})
// page: the months were paged; gives the last month shown as "YYYY-MM" (range mode).
const emit = defineEmits(['update:modelValue', 'page'])

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const today = isoDay(new Date())
const maxMonth = startOfMonth(parseKey(props.max))
// LG keeps a few years of history; don't page back forever.
const minMonth = new Date(maxMonth.getFullYear() - 3, 0, 1)

// ---- Selection state ----
const pendingFrom = ref(null) // first end picked, waiting for the second
const hover = ref(null)
const valueRange = computed(() => {
  const v = props.modelValue
  if (!v) return null
  return typeof v === 'string' ? { from: v, to: v } : v
})
/** The range drawn: the picked one, or start → hovered day while picking. */
const drawn = computed(() => {
  if (pendingFrom.value) {
    const h = hover.value && !isDisabled(hover.value) ? hover.value : pendingFrom.value
    return h < pendingFrom.value ? { from: h, to: pendingFrom.value } : { from: pendingFrom.value, to: h }
  }
  return valueRange.value
})

// ---- Months shown: the last one holds the end of the selection ----
const lastMonth = ref(startOfMonth(parseKey(valueRange.value?.to || props.max)))
watch(
  () => valueRange.value?.to,
  (to) => to && !pendingFrom.value && (lastMonth.value = startOfMonth(parseKey(to))),
)
const firstMonth = computed(() => addMonths(lastMonth.value, -(props.months - 1)))
const canPrev = computed(() => firstMonth.value > minMonth)
const canNext = computed(() => lastMonth.value < maxMonth)
function shift(n) {
  lastMonth.value = addMonths(lastMonth.value, n)
  if (props.mode === 'range' && !pendingFrom.value) emit('page', isoMonth(lastMonth.value))
}

const shown = computed(() =>
  Array.from({ length: props.months }, (_, i) => {
    const first = addMonths(firstMonth.value, i)
    const key = isoMonth(first)
    const start = addDays(first, -first.getDay())
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
    const end = addDays(last, 6 - last.getDay())
    const weeks = []
    for (let d = start; d <= end; d = addDays(d, 7)) {
      weeks.push(
        Array.from({ length: 7 }, (_, k) => {
          const date = addDays(d, k)
          return {
            iso: isoDay(date),
            day: date.getDate(),
            outside: isoMonth(date) !== key,
            label: date.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
          }
        }),
      )
    }
    return { key, title: first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' }), weeks }
  }),
)

// ---- Day state ----
function isDisabled(iso) {
  if (iso > props.max) return true
  // While picking a range, days that would make it too long.
  if (pendingFrom.value && props.maxDays) {
    const a = parseKey(pendingFrom.value)
    const b = parseKey(iso)
    if (daysBetween(a < b ? a : b, a < b ? b : a) > props.maxDays) return true
  }
  return false
}
const inRange = (iso) => !!drawn.value && iso >= drawn.value.from && iso <= drawn.value.to
const isStart = (iso) => !!drawn.value && iso === drawn.value.from
const isEndDay = (iso) => !!drawn.value && iso === drawn.value.to
const isEnd = (iso) => isStart(iso) || isEndDay(iso)
const billed = (iso) => props.billedRanges.some((r) => iso >= r.from && iso <= r.to)

function cellClass(d) {
  const single = drawn.value && drawn.value.from === drawn.value.to
  return {
    'cal-cell--band': props.mode === 'range' && !single && inRange(d.iso),
    'cal-cell--start': props.mode === 'range' && !single && isStart(d.iso),
    'cal-cell--end': props.mode === 'range' && !single && isEndDay(d.iso),
  }
}
function dayClass(d) {
  return {
    'cal-day--outside': d.outside,
    'cal-day--today': d.iso === today,
    // Days of the next/previous month repeat in another month: no solid pill there.
    'cal-day--selected': !d.outside && isEnd(d.iso),
  }
}

function pick(iso) {
  if (props.mode === 'single') {
    emit('update:modelValue', iso)
    return
  }
  if (!pendingFrom.value) {
    pendingFrom.value = iso
    return
  }
  const a = pendingFrom.value
  pendingFrom.value = null
  emit('update:modelValue', iso < a ? { from: iso, to: a } : { from: a, to: iso })
}
</script>

<style scoped>
.cal {
  --cell: 36px;
  padding: 8px 6px 4px;
  user-select: none;
}
.cal-months {
  display: flex;
  gap: 24px;
}
.cal-month {
  width: calc(var(--cell) * 7);
}
.cal-caption {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: var(--cell);
  margin-bottom: 8px;
}
.cal-title {
  font-size: 14px;
  font-weight: 650;
  color: var(--app-ink);
}
.cal-nav {
  position: absolute;
  top: 2px;
  color: var(--app-muted);
}
.cal-nav--prev {
  left: 0;
}
.cal-nav--next {
  right: 0;
}
.cal-weekdays {
  display: grid;
  grid-template-columns: repeat(7, var(--cell));
  margin-bottom: 4px;
}
.cal-weekdays span {
  text-align: center;
  font-size: 12.5px;
  color: var(--app-muted);
}
.cal-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cal-week {
  display: grid;
  grid-template-columns: repeat(7, var(--cell));
}
.cal-cell {
  position: relative;
  height: var(--cell);
}
/* Range band: shaded across the row, rounded at the range ends and row edges. */
.cal-cell--band {
  background: var(--app-surface-3);
}
.cal-cell--band:first-child,
.cal-cell--start {
  border-top-left-radius: 10px;
  border-bottom-left-radius: 10px;
}
.cal-cell--band:last-child,
.cal-cell--end {
  border-top-right-radius: 10px;
  border-bottom-right-radius: 10px;
}
.cal-day {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 10px;
  background: transparent;
  font: inherit;
  font-size: 13.5px;
  font-variant-numeric: tabular-nums;
  color: var(--app-ink);
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.cal-day:hover:not(:disabled):not(.cal-day--selected) {
  background: var(--app-surface-2);
  box-shadow: inset 0 0 0 1px var(--app-border-strong);
}
.cal-day:focus-visible {
  outline: 2px solid var(--app-focus, #3b82f6);
  outline-offset: 1px;
}
.cal-day--outside {
  color: var(--app-faint);
}
.cal-day--today {
  background: var(--app-surface-3);
  font-weight: 650;
}
.cal-day--selected,
.cal-day--selected.cal-day--today {
  background: var(--app-primary-solid);
  color: #fff;
  font-weight: 650;
}
.cal-day:disabled {
  color: var(--app-faint);
  opacity: 0.45;
  cursor: default;
}
.cal-dot {
  position: absolute;
  left: 50%;
  bottom: 3px;
  z-index: 2;
  width: 5px;
  height: 5px;
  margin-left: -2.5px;
  border-radius: 50%;
  background: #10b981;
  pointer-events: none;
}
.cal-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--app-muted);
}
.cal-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.cal-legend-day {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  font-size: 11px;
  color: var(--app-ink);
}
.cal-legend-day .cal-dot {
  bottom: -2px;
}
</style>
