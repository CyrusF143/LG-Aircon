<script setup>
import { computed, ref } from 'vue'
import {
  CalendarCell,
  CalendarCellTrigger,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHead,
  CalendarGridRow,
  CalendarHeadCell,
  CalendarHeader,
  CalendarHeading,
  CalendarNext,
  CalendarPrev,
  CalendarRoot,
} from 'reka-ui'
import { getLocalTimeZone, parseDate, today } from '@internationalized/date'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { LOCALE } from 'src/lib/format'
import { cn } from 'src/lib/utils'
import { cal } from './calendar'
import PickerShell from './PickerShell.vue'

/** One day, up to today. v-model: "YYYY-MM-DD". */
const model = defineModel({ type: String, required: true })

const open = ref(false)
const max = today(getLocalTimeZone())
const value = computed(() => {
  try {
    return parseDate(model.value)
  } catch {
    return max
  }
})

const text = computed(() =>
  value.value.toDate(getLocalTimeZone()).toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
)
const isToday = computed(() => value.value.compare(max) >= 0)

function pick(v) {
  if (!v) return
  model.value = v.toString()
  open.value = false
}
const step = (n) => pick(value.value.add({ days: n }))
function goToday() {
  pick(max)
}
</script>

<template>
  <PickerShell
    v-model:open="open"
    label="Day"
    :text="text"
    prev-label="Previous day"
    next-label="Next day"
    :can-next="!isToday"
    @prev="step(-1)"
    @next="step(1)"
  >
    <CalendarRoot
      v-slot="{ weekDays, grid }"
      :model-value="value"
      :max-value="max"
      :locale="LOCALE"
      fixed-weeks
      weekday-format="short"
      @update:model-value="pick"
    >
      <CalendarHeader :class="cal.header">
        <CalendarPrev :class="cal.nav" aria-label="Previous month"><ChevronLeft /></CalendarPrev>
        <CalendarHeading :class="cal.heading" />
        <CalendarNext :class="cal.nav" aria-label="Next month"><ChevronRight /></CalendarNext>
      </CalendarHeader>
      <CalendarGrid v-for="month in grid" :key="month.value.toString()" :class="cal.grid">
        <CalendarGridHead>
          <CalendarGridRow>
            <CalendarHeadCell v-for="d in weekDays" :key="d" :class="cal.headCell">{{ d.slice(0, 2) }}</CalendarHeadCell>
          </CalendarGridRow>
        </CalendarGridHead>
        <CalendarGridBody>
          <CalendarGridRow v-for="(week, i) in month.rows" :key="i">
            <CalendarCell v-for="d in week" :key="d.toString()" :date="d" :class="cal.cell">
              <CalendarCellTrigger :day="d" :month="month.value" :class="cal.day" />
            </CalendarCell>
          </CalendarGridRow>
        </CalendarGridBody>
      </CalendarGrid>
    </CalendarRoot>
    <div class="mt-2 flex justify-end border-t border-slate-100 pt-2">
      <button type="button" :class="cn(cal.preset, 'text-blue-600')" @click="goToday">Today</button>
    </div>
  </PickerShell>
</template>
