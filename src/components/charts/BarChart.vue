<script setup>
import { computed, ref, useId } from 'vue'
import { useElementSize } from '@vueuse/core'
import { niceAxis, tickDigits } from 'src/lib/energy'
import { fmtNumber, fmtPeso } from 'src/lib/format'
import { cn } from 'src/lib/utils'

/**
 * Bar chart for hourly, daily and monthly energy (kWh) or bill costs (₱). Drawn at the container's
 * real width (1 SVG unit = 1 px) so text keeps its size.
 *
 * bars: [{ key, label, value (in `unit`, or null = no data), estimate?, title, lines? }]
 *   - `label` goes on the x axis (every `labelEvery`-th bar, auto if 0)
 *   - `title` and `lines` fill the tooltip
 *   - `estimate` draws a hatched bar (recorder estimate)
 *
 * Keyboard: focus the chart, ←/→ (Home/End) move between bars, Enter selects.
 * The active bar's tooltip text is announced to screen readers.
 */
const props = defineProps({
  bars: { type: Array, required: true },
  height: { type: Number, default: 260 },
  labelEvery: { type: Number, default: 0 },
  /** Bars are clickable (emit `select`). */
  selectable: Boolean,
  ariaLabel: { type: String, required: true },
  /** 'kWh' or '₱'. */
  unit: { type: String, default: 'kWh' },
  emptyText: { type: String, default: 'No use in this period' },
  class: { type: [String, Array, Object], default: '' },
})
const emit = defineEmits(['select'])

const uid = useId()
const hatchId = `hatch-${uid}`
const liveId = `live-${uid}`

const wrap = ref(null)
const { width } = useElementSize(wrap)
const W = computed(() => Math.max(260, Math.round(width.value || 640)))

const P = computed(() => {
  const left = 40
  const right = W.value - 2
  const top = 10
  const bottom = props.height - 24
  const slot = (right - left) / Math.max(1, props.bars.length)
  const gap = Math.min(10, Math.max(2, slot * 0.28))
  return { left, right, top, bottom, slot, gap }
})

const maxValue = computed(() => Math.max(0, ...props.bars.map((b) => b.value || 0)))
const axis = computed(() => niceAxis(maxValue.value || 1))
const digits = computed(() => tickDigits(axis.value.step))
const y = (v) => P.value.bottom - (v / axis.value.top) * (P.value.bottom - P.value.top)
const slotX = (i) => P.value.left + i * P.value.slot

const every = computed(() => props.labelEvery || Math.max(1, Math.ceil(38 / P.value.slot)))

/** Bar with rounded top corners, flat on the baseline. */
function barPath(i, v) {
  const { gap, slot, bottom } = P.value
  const x = slotX(i) + gap / 2
  const w = Math.max(1, slot - gap)
  const top = Math.min(y(v), bottom - 2) // a sliver stays visible for tiny values
  const r = Math.min(4, w / 2, bottom - top)
  return `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${bottom}Z`
}

// ---- Active bar (hover, tap, keyboard) ----
const active = ref(null)
const activeBar = computed(() => (active.value == null ? null : props.bars[active.value]))
const tooltipLeft = computed(() => {
  if (active.value == null) return 0
  const x = slotX(active.value) + P.value.slot / 2
  return Math.min(W.value - 80, Math.max(80, x))
})
const valueText = (b) =>
  b.value == null ? 'No data' : props.unit === '₱' ? fmtPeso(b.value) : `${fmtNumber(b.value, 2)} ${props.unit}`
const liveText = computed(() => (activeBar.value ? [activeBar.value.title, valueText(activeBar.value), ...(activeBar.value.lines || [])].join(', ') : ''))

function onKey(e) {
  const n = props.bars.length
  if (!n) return
  const keys = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity }
  if (e.key in keys) {
    e.preventDefault()
    const cur = active.value ?? (e.key === 'ArrowLeft' ? n : -1)
    active.value = Math.min(n - 1, Math.max(0, cur + keys[e.key]))
  } else if ((e.key === 'Enter' || e.key === ' ') && props.selectable && activeBar.value) {
    e.preventDefault()
    emit('select', activeBar.value)
  } else if (e.key === 'Escape') {
    active.value = null
  }
}
function onClick(i) {
  active.value = i
  if (props.selectable) emit('select', props.bars[i])
}
</script>

<template>
  <div
    ref="wrap"
    :class="cn('focus-ring relative rounded-xl outline-none', selectable && 'cursor-pointer', props.class)"
    tabindex="0"
    role="group"
    :aria-label="`${ariaLabel}. Use the arrow keys to read each bar${selectable ? ', Enter to open it' : ''}.`"
    :aria-describedby="liveId"
    @keydown="onKey"
    @mouseleave="active = null"
    @blur="active = null"
  >
    <svg :width="W" :height="height" :viewBox="`0 0 ${W} ${height}`" class="block select-none" aria-hidden="true">
      <defs>
        <pattern :id="hatchId" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" class="fill-energy/35" />
          <line x1="0" y1="0" x2="0" y2="6" class="stroke-energy" stroke-width="2" />
        </pattern>
      </defs>

      <!-- Grid + y axis (kWh) -->
      <g v-for="t in axis.ticks" :key="t">
        <line
          :x1="P.left"
          :x2="P.right"
          :y1="y(t)"
          :y2="y(t)"
          :class="t === 0 ? 'stroke-slate-200' : 'stroke-slate-100'"
          stroke-width="1"
        />
        <text :x="P.left - 8" :y="y(t) + 4" text-anchor="end" class="fill-slate-400 text-[11px] tabular-nums">
          {{ fmtNumber(t, digits) }}
        </text>
      </g>

      <!-- Hover band -->
      <rect
        v-if="active != null"
        :x="slotX(active)"
        :y="P.top"
        :width="P.slot"
        :height="P.bottom - P.top"
        rx="6"
        class="fill-energy/8"
      />

      <!-- Bars -->
      <g v-for="(b, i) in bars" :key="b.key">
        <path
          v-if="b.value > 0"
          :d="barPath(i, b.value)"
          :fill="b.estimate ? `url(#${hatchId})` : undefined"
          :class="[!b.estimate && 'fill-energy', 'transition-opacity', active != null && active !== i && 'opacity-60']"
        />
        <line
          v-else-if="b.value == null"
          :x1="slotX(i) + P.gap / 2"
          :x2="slotX(i) + P.slot - P.gap / 2"
          :y1="P.bottom - 1"
          :y2="P.bottom - 1"
          class="stroke-slate-300"
          stroke-width="2"
          stroke-dasharray="2 2"
        />
        <text
          v-if="i % every === 0"
          :x="slotX(i) + P.slot / 2"
          :y="height - 6"
          text-anchor="middle"
          class="fill-slate-400 text-[11px]"
        >
          {{ b.label }}
        </text>
        <!-- Hit area -->
        <rect
          :x="slotX(i)"
          :y="0"
          :width="P.slot"
          :height="height"
          fill="transparent"
          @pointerenter="active = i"
          @click="onClick(i)"
        />
      </g>

      <text
        v-if="maxValue === 0"
        :x="(P.left + P.right) / 2"
        :y="(P.top + P.bottom) / 2"
        text-anchor="middle"
        class="fill-slate-400 text-sm"
      >
        {{ emptyText }}
      </text>
    </svg>

    <!-- Tooltip -->
    <div
      v-if="activeBar"
      class="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-xl bg-tooltip px-3 py-2 text-xs text-white shadow-lg"
      :style="{ left: `${tooltipLeft}px` }"
    >
      <p class="font-medium text-white/70">{{ activeBar.title }}</p>
      <p class="text-sm font-semibold tabular-nums">{{ valueText(activeBar) }}</p>
      <p v-for="l in activeBar.lines || []" :key="l" class="text-white/70">{{ l }}</p>
    </div>

    <p :id="liveId" class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>
