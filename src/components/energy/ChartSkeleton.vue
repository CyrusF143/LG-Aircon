<template>
  <div class="chart-skeleton" :style="{ height: `${height}px` }" aria-busy="true" aria-label="Loading chart">
    <q-skeleton v-for="i in bars" :key="i" type="rect" :height="`${20 + ((i * 37) % 70)}%`" class="chart-skeleton-bar" />
  </div>
</template>

<script setup>
defineProps({
  bars: { type: Number, default: 16 },
  height: { type: Number, default: 240 },
})
</script>

<style scoped>
.chart-skeleton {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  padding: 0 4px 28px 48px;
}
.chart-skeleton-bar {
  flex: 1;
  border-radius: 6px 6px 2px 2px;
}
</style>
