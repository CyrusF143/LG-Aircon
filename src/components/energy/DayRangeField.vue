<script setup>
import { computed, ref, watch } from 'vue'
import {
  RangeCalendarCell,
  RangeCalendarCellTrigger,
  RangeCalendarGrid,
  RangeCalendarGridBody,
  RangeCalendarGridHead,
  RangeCalendarGridRow,
  RangeCalendarHeadCell,
  RangeCalendarHeader,
  RangeCalendarHeading,
  RangeCalendarNext,
  RangeCalendarPrev,
  RangeCalendarRoot,
} from 'reka-ui'
import { getLocalTimeZone, parseDate, today } from '@internationalized/date'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { LOCALE } from 'src/lib/format'
import { MAX_DAILY_DAYS, addDays, isoDay, parseKey, shiftDayRange, startOfMonth } from 'src/lib/energy'
import { cn } from 'src/lib/utils'
import { cal } from './calendar'
import PickerShell from './PickerShell.vue'

/**
 * A range of days up to today, at most 32 days (LG's limit, about one billing
 * period). v-model: { from: "YYYY-MM-DD", to: "YYYY-MM-DD" }.
 */
const model = defineModel({ type: Object, required: true })

const open = ref(false)
const max = today(getLocalTimeZone())
const maxDate = max.toDate(getLocalTimeZone())

const from = computed(() => parseKey(model.value.from) || startOfMonth(maxDate))
const to = computed(() => parseKey(model.value.to) || maxDate)

const fmt = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric', year: 'numeric' })
const text = computed(() => fmt.formatRange(from.value, to.value))

// Draft while picking; applied once both ends are chosen.
const draft = ref(null)
watch(open, (o) => {
  if (o) draft.value = { start: parseDate(isoDay(from.value)), end: parseDate(isoDay(to.value)) }
})
function onDraft(v) {
  draft.value = v
  if (v?.start && v?.end) apply(v.start.toDate(getLocalTimeZone()), v.end.toDate(getLocalTimeZone()))
}

function apply(a, b) {
  model.value = { from: isoDay(a), to: isoDay(b) }
  open.value = false
}

const presets = computed(() => [
  { label: 'This month', from: startOfMonth(maxDate), to: maxDate },
  { label: 'Last month', ...shiftDayRange({ from: startOfMonth(maxDate), to: maxDate }, -1, maxDate) },
  { label: 'Last 7 days', from: addDays(maxDate, -6), to: maxDate },
  { label: 'Last 30 days', from: addDays(maxDate, -29), to: maxDate },
])
const isPreset = (p) => isoDay(p.from) === isoDay(from.value) && isoDay(p.to) === isoDay(to.value)

const prev = computed(() => shiftDayRange({ from: from.value, to: to.value }, -1, maxDate))
const next = computed(() => shiftDayRange({ from: from.value, to: to.value }, 1, maxDate))
</script>

<template>
  <PickerShell
    v-model:open="open"
    label="Days"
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
      <div>
        <RangeCalendarRoot
          v-slot="{ weekDays, grid }"
          :model-value="draft"
          :max-value="max"
          :maximum-days="MAX_DAILY_DAYS"
          :locale="LOCALE"
          fixed-weeks
          weekday-format="short"
          @update:model-value="onDraft"
        >
          <RangeCalendarHeader :class="cal.header">
            <RangeCalendarPrev :class="cal.nav" aria-label="Previous month"><ChevronLeft /></RangeCalendarPrev>
            <RangeCalendarHeading :class="cal.heading" />
            <RangeCalendarNext :class="cal.nav" aria-label="Next month"><ChevronRight /></RangeCalendarNext>
          </RangeCalendarHeader>
          <RangeCalendarGrid v-for="month in grid" :key="month.value.toString()" :class="cal.grid">
            <RangeCalendarGridHead>
              <RangeCalendarGridRow>
                <RangeCalendarHeadCell v-for="d in weekDays" :key="d" :class="cal.headCell">
                  {{ d.slice(0, 2) }}
                </RangeCalendarHeadCell>
              </RangeCalendarGridRow>
            </RangeCalendarGridHead>
            <RangeCalendarGridBody>
              <RangeCalendarGridRow v-for="(week, i) in month.rows" :key="i">
                <RangeCalendarCell v-for="d in week" :key="d.toString()" :date="d" :class="cal.cell">
                  <RangeCalendarCellTrigger :day="d" :month="month.value" :class="cn(cal.day, cal.rangeDay)" />
                </RangeCalendarCell>
              </RangeCalendarGridRow>
            </RangeCalendarGridBody>
          </RangeCalendarGrid>
        </RangeCalendarRoot>
        <p class="mt-2 text-center text-[11px] text-slate-500">
          Pick a start and end day · up to {{ MAX_DAILY_DAYS }} days
        </p>
      </div>
    </div>
  </PickerShell>
</template>
