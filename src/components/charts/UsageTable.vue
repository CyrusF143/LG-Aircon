<script setup>
import { computed } from 'vue'
import { ChevronRight } from 'lucide-vue-next'
import { fmtNumber } from 'src/lib/format'
import { cn } from 'src/lib/utils'

/**
 * Table view of a chart: one row per period with a meter bar.
 * rows: [{ key, label, value (kWh | null), estimate?, note? }]
 * `selectable`: rows are buttons (emit `select`), e.g. a day → its hours.
 */
const props = defineProps({
  rows: { type: Array, required: true },
  periodLabel: { type: String, default: 'Period' },
  caption: { type: String, required: true },
  selectable: Boolean,
  selectLabel: { type: String, default: 'Open' },
  class: { type: [String, Array, Object], default: '' },
})
const emit = defineEmits(['select'])

const max = computed(() => Math.max(0, ...props.rows.map((r) => r.value || 0)))
const hasNotes = computed(() => props.rows.some((r) => r.note))
</script>

<template>
  <div :class="cn('max-h-[420px] overflow-auto rounded-xl ring-1 ring-inset ring-slate-100', props.class)">
    <table class="w-full border-collapse text-sm">
      <caption class="sr-only">{{ caption }}</caption>
      <thead class="sticky top-0 z-10 bg-surface/95 backdrop-blur">
        <tr class="text-left text-xs font-medium uppercase tracking-wide text-slate-500">
          <th scope="col" class="px-4 py-2.5 font-medium">{{ periodLabel }}</th>
          <th scope="col" class="w-full px-2 py-2.5 font-medium max-sm:hidden"><span class="sr-only">Share</span></th>
          <th v-if="hasNotes" scope="col" class="px-2 py-2.5 font-medium max-md:hidden">Source</th>
          <th scope="col" class="px-4 py-2.5 text-right font-medium">kWh</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.key" class="border-t border-slate-100">
          <th scope="row" class="whitespace-nowrap px-4 py-2 text-left font-medium text-ink">
            <button
              v-if="selectable"
              type="button"
              class="focus-ring -mx-1.5 inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 hover:bg-sky-50 hover:text-blue-700"
              :aria-label="`${selectLabel} ${r.label}`"
              @click="emit('select', r)"
            >
              {{ r.label }}<ChevronRight class="size-3.5 text-slate-400" aria-hidden="true" />
            </button>
            <template v-else>{{ r.label }}</template>
          </th>
          <td class="px-2 py-2 max-sm:hidden">
            <div class="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                :class="cn('h-full rounded-full', r.estimate ? 'bg-energy/45' : 'bg-energy')"
                :style="{ width: `${max > 0 && r.value > 0 ? Math.max(2, (r.value / max) * 100) : 0}%` }"
              />
            </div>
          </td>
          <td v-if="hasNotes" class="whitespace-nowrap px-2 py-2 text-xs text-slate-500 max-md:hidden">{{ r.note }}</td>
          <td class="whitespace-nowrap px-4 py-2 text-right tabular-nums" :class="r.value > 0 ? 'font-semibold text-ink' : 'text-slate-400'">
            {{ r.value == null ? 'No data' : fmtNumber(r.value, 2) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
