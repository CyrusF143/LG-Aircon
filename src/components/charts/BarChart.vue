<template>
  <div ref="wrap" class="bar-chart" @mouseleave="hover = null">
    <svg
      :width="G.width"
      :height="G.height"
      :viewBox="`0 0 ${G.width} ${G.height}`"
      role="img"
      :aria-label="ariaLabel"
      class="bar-chart-svg"
    >
      <defs>
        <pattern :id="hatchId" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" class="bc-hatch-bg" />
          <line x1="0" y1="0" x2="0" y2="5" class="bc-hatch-line" />
        </pattern>
        <!-- Stacked bars: segments are clipped to the bar's rounded shape -->
        <template v-for="(b, i) in bars" :key="'c' + b.key">
          <clipPath v-if="b.segments?.length && b.value > 0" :id="`${hatchId}-c${i}`">
            <path :d="barPath(i, b.value)" />
          </clipPath>
        </template>
      </defs>

      <!-- Grid + y labels -->
      <g v-for="t in ticks" :key="'t' + t.v">
        <line
          :x1="G.left"
          :x2="G.right"
          :y1="yOf(t.v)"
          :y2="yOf(t.v)"
          :class="t.v === 0 ? 'bc-axis' : 'bc-grid'"
        />
        <text :x="G.left - 8" :y="yOf(t.v) + 4" text-anchor="end" class="bc-label">{{ t.label }}</text>
      </g>
      <text v-if="unit" :x="G.left - 8" y="12" text-anchor="end" class="bc-label bc-unit">{{ unit }}</text>

      <text
        v-if="maxValue === 0"
        :x="(G.left + G.right) / 2"
        :y="(G.top + G.bottom) / 2"
        text-anchor="middle"
        class="bc-empty"
      >{{ emptyText }}</text>

      <!-- Hover column -->
      <rect
        v-if="hover != null"
        :x="slotX(hover)"
        :y="G.top"
        :width="G.slot"
        :height="G.bottom - G.top"
        rx="6"
        class="bc-hover"
      />

      <!-- Bars -->
      <g v-for="(b, i) in bars" :key="'b' + b.key">
        <g
          v-if="b.value > 0 && b.segments?.length"
          :clip-path="`url(#${hatchId}-c${i})`"
          :class="['bc-stack', { 'bc-bar--dim': hover != null && hover !== i }]"
        >
          <rect
            v-for="(s, k) in stackRects(i, b)"
            :key="k"
            :x="s.x"
            :y="s.y"
            :width="s.w"
            :height="s.h"
            :fill="s.color"
          />
        </g>
        <path
          v-else-if="b.value > 0"
          :d="barPath(i, b.value)"
          :class="['bc-bar', { 'bc-bar--estimate': b.variant === 'estimate', 'bc-bar--dim': hover != null && hover !== i }]"
          :fill="b.variant === 'estimate' ? `url(#${hatchId})` : undefined"
        />
        <line
          v-else-if="b.value == null"
          :x1="slotX(i) + G.gap / 2 + 1"
          :x2="slotX(i) + G.slot - G.gap / 2 - 1"
          :y1="G.bottom - 1"
          :y2="G.bottom - 1"
          class="bc-nodata"
        />
        <rect
          :x="slotX(i)"
          :y="G.top"
          :width="G.slot"
          :height="G.bottom - G.top + 20"
          fill="transparent"
          :class="{ 'bc-hit--link': clickable }"
          @mouseenter="hover = i"
          @click="onClick(i)"
        />
      </g>

      <!-- X labels -->
      <template v-for="(b, i) in bars" :key="'x' + b.key">
        <text
          v-if="i % labelEvery === 0"
          :x="slotX(i) + G.slot / 2"
          :y="G.bottom + 18"
          text-anchor="middle"
          class="bc-label"
        >{{ b.label }}</text>
      </template>
    </svg>

    <!-- Keyboard access: one focusable button per bar, laid over the chart -->
    <div class="bc-keys" :style="{ left: G.left + 'px', width: G.right - G.left + 'px', top: G.top + 'px', height: G.bottom - G.top + 'px' }">
      <button
        v-for="(b, i) in bars"
        :key="'k' + b.key"
        type="button"
        class="bc-key"
        :aria-label="b.ariaLabel || `${b.label}: ${b.value == null ? 'no data' : b.value}`"
        @focus="hover = i"
        @blur="hover = null"
        @click="onClick(i)"
      />
    </div>

    <div v-if="hover != null && bars[hover]" class="bc-tooltip" :style="{ left: tooltipLeft + '%' }">
      <slot name="tooltip" :bar="bars[hover]" :index="hover">
        <div class="bc-tt-title">{{ bars[hover].label }}</div>
        <div class="bc-tt-value">{{ bars[hover].value == null ? 'No data' : bars[hover].value }}</div>
      </slot>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'

// Responsive SVG bar chart. Drawn at the container's real width (1 unit = 1px) so text
// never stretches. Bars: [{ key, label, value (number | null = no data), variant?, ariaLabel?,
//   segments?: [{ value, color }] stacked bottom to top, summing to value }]
const props = defineProps({
  bars: { type: Array, required: true },
  unit: { type: String, default: '' },
  height: { type: Number, default: 260 },
  /** decimals on the y axis labels; null = automatic */
  decimals: { type: Number, default: null },
  emptyText: { type: String, default: 'No usage in this period' },
  ariaLabel: { type: String, default: 'Bar chart' },
  clickable: { type: Boolean, default: false },
})
const emit = defineEmits(['select'])

const hatchId = `hatch-${Math.random().toString(36).slice(2, 8)}`
const hover = ref(null)

const wrap = ref(null)
const width = ref(800)
let observer = null
watch(wrap, (el) => {
  observer?.disconnect()
  if (!el) return
  observer = new ResizeObserver(([entry]) => {
    width.value = Math.max(280, Math.round(entry.contentRect.width))
  })
  observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())

const G = computed(() => {
  const w = width.value
  const left = 48
  const right = w - 6
  const n = Math.max(1, props.bars.length)
  const slot = (right - left) / n
  return {
    width: w,
    height: props.height,
    left,
    right,
    top: 24,
    bottom: props.height - 28,
    slot,
    gap: Math.min(10, Math.max(2, slot * 0.28)),
  }
})

const maxValue = computed(() => Math.max(0, ...props.bars.map((b) => b.value || 0)))

// "Nice" axis: 4 equal steps of 1/2/5 × 10^n.
const axis = computed(() => {
  const raw = (maxValue.value || 1) / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw)
  const autoDecimals = Math.min(3, String(+step.toPrecision(2)).split('.')[1]?.length || 0)
  return { step, top: step * 4, decimals: props.decimals ?? autoDecimals }
})
const ticks = computed(() =>
  [0, 1, 2, 3, 4].map((i) => {
    const v = i * axis.value.step
    return { v, label: v.toLocaleString(undefined, { minimumFractionDigits: axis.value.decimals, maximumFractionDigits: axis.value.decimals }) }
  }),
)

const yOf = (v) => G.value.bottom - (v / axis.value.top) * (G.value.bottom - G.value.top)
const slotX = (i) => G.value.left + i * G.value.slot

// Bar with rounded top corners, flat on the baseline.
const barPath = (i, v) => {
  const { gap, slot, bottom } = G.value
  const x = slotX(i) + gap / 2
  const w = Math.max(1, slot - gap)
  const y = Math.min(yOf(v), bottom - 1.5)
  const r = Math.min(5, w / 2, bottom - y)
  return `M${x},${bottom}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${bottom}Z`
}

// Stacked segments (bottom first) as rects; the bar's clip path rounds the top.
const stackRects = (i, b) => {
  const { gap, slot, bottom } = G.value
  const x = slotX(i) + gap / 2
  const w = Math.max(1, slot - gap)
  let base = 0
  const out = []
  for (const s of b.segments) {
    const v = Math.max(0, s.value || 0)
    if (!v) continue
    const yTop = yOf(base + v)
    const yBottom = base === 0 ? bottom : yOf(base)
    out.push({ x, y: yTop, w, h: Math.max(0, yBottom - yTop) + (base === 0 ? 0 : 0.5), color: s.color })
    base += v
  }
  return out
}

// Thin out x labels so they don't collide (~44px each).
const labelEvery = computed(() => Math.max(1, Math.ceil(44 / G.value.slot)))

const tooltipLeft = computed(() => {
  if (hover.value == null) return 50
  const center = slotX(hover.value) + G.value.slot / 2
  return Math.min(86, Math.max(14, (center / G.value.width) * 100))
})

const onClick = (i) => {
  hover.value = i
  if (props.clickable) emit('select', props.bars[i], i)
}
</script>

<style scoped>
.bar-chart {
  position: relative;
  width: 100%;
  user-select: none;
}
.bar-chart-svg {
  display: block;
  overflow: visible;
}
.bc-grid {
  stroke: var(--chart-grid);
  stroke-width: 1;
}
.bc-axis {
  stroke: var(--chart-axis);
  stroke-width: 1;
}
.bc-label {
  fill: var(--chart-label);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.bc-unit {
  font-weight: 600;
}
.bc-empty {
  fill: var(--app-muted);
  font-size: 13px;
}
.bc-hover {
  fill: var(--chart-hover);
}
.bc-bar {
  fill: var(--bar-color, var(--tone-energy));
  transition: opacity 0.15s;
}
.bc-bar--dim {
  opacity: 0.55;
}
.bc-hatch-bg {
  fill: var(--tone-estimate);
}
.bc-hatch-line {
  stroke: var(--tone-energy);
  stroke-width: 1.2;
  stroke-opacity: 0.5;
}
.bc-nodata {
  stroke: var(--app-faint);
  stroke-width: 2;
  stroke-dasharray: 2 2;
}
.bc-hit--link {
  cursor: pointer;
}
.bc-keys {
  position: absolute;
  display: flex;
  pointer-events: none;
}
.bc-key {
  flex: 1;
  border: 0;
  padding: 0;
  background: transparent;
  opacity: 0;
}
.bc-key:focus-visible {
  opacity: 1;
  outline: 2px solid var(--app-focus);
  outline-offset: -2px;
  border-radius: 6px;
}
.bc-tooltip {
  position: absolute;
  top: 0;
  transform: translate(-50%, -6px);
  min-width: 132px;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--app-tooltip);
  color: #f8fafc;
  font-size: 12px;
  line-height: 1.4;
  pointer-events: none;
  box-shadow: 0 10px 28px -8px rgba(11, 31, 75, 0.45);
  z-index: 2;
}
.bc-tooltip :deep(.bc-tt-title) {
  font-weight: 600;
  opacity: 0.8;
}
.bc-tooltip :deep(.bc-tt-value) {
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.bc-tooltip :deep(.bc-tt-sub) {
  opacity: 0.75;
}
</style>
