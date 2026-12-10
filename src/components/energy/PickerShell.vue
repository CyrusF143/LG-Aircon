<script setup>
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import IconButton from 'src/components/ui/IconButton.vue'

/**
 * Date field chrome shared by DayField / DayRangeField / MonthRangeField:
 * [‹ previous] [ text ▾ popover ] [next ›]. The popover body is the slot.
 */
const open = defineModel('open', { type: Boolean, default: false })
defineProps({
  /** Accessible name of the field, e.g. "Day". */
  label: { type: String, required: true },
  text: { type: String, required: true },
  prevLabel: { type: String, required: true },
  nextLabel: { type: String, required: true },
  canPrev: { type: Boolean, default: true },
  canNext: { type: Boolean, default: true },
})
defineEmits(['prev', 'next'])
</script>

<template>
  <div class="flex items-center gap-1" role="group" :aria-label="label">
    <IconButton :label="prevLabel" variant="outline" :disabled="!canPrev" @click="$emit('prev')"><ChevronLeft /></IconButton>
    <PopoverRoot v-model:open="open">
      <PopoverTrigger
        class="focus-ring inline-flex h-10 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-surface px-3 text-sm font-medium text-ink transition hover:bg-slate-50 sm:flex-none"
        :aria-label="`${label}: ${text}. Change`"
      >
        <CalendarDays class="size-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span class="truncate tabular-nums">{{ text }}</span>
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverContent
          align="center"
          :side-offset="8"
          :collision-padding="12"
          class="panel z-50 max-w-[calc(100vw-24px)] p-3 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <slot />
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
    <IconButton :label="nextLabel" variant="outline" :disabled="!canNext" @click="$emit('next')"><ChevronRight /></IconButton>
  </div>
</template>
