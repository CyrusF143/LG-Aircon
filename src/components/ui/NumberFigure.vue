<template>
  <span class="figure" :class="`size-${size}`">
    <span class="figure-value">{{ value }}</span>
    <span v-if="unit" class="figure-unit">{{ unit }}</span>
  </span>
</template>

<script setup>
// Big number with a smaller muted unit beside it, e.g. "12.4 kWh".
defineProps({
  value: { type: [String, Number], default: '—' },
  unit: { type: String, default: '' },
  /** sm | md | lg | xl */
  size: { type: String, default: 'md' },
})
</script>

<style scoped>
.figure {
  display: inline-flex;
  align-items: baseline;
  gap: 0.25em;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  color: var(--app-ink);
  font-weight: 650;
  line-height: 1.1;
  white-space: nowrap;
}
.figure-unit {
  font-size: 0.5em;
  font-weight: 500;
  letter-spacing: 0;
  color: var(--app-muted);
}
.size-sm { font-size: 18px; }
.size-md { font-size: 24px; }
.size-lg { font-size: 30px; }
.size-xl { font-size: 40px; }
.size-sm .figure-unit { font-size: 0.68em; }
.size-md .figure-unit { font-size: 0.58em; }
</style>
