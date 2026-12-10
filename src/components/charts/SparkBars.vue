<template>
  <svg class="spark" :viewBox="`0 0 ${values.length * 6} 32`" preserveAspectRatio="none" aria-hidden="true">
    <rect
      v-for="(v, i) in values"
      :key="i"
      :x="i * 6 + 1"
      :y="32 - h(v)"
      width="4"
      :height="h(v)"
      rx="1.5"
    />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

// Tiny bar sparkline (decorative; the tile shows the number).
const props = defineProps({ values: { type: Array, required: true } })
const max = computed(() => Math.max(0, ...props.values.map((v) => v || 0)))
const h = (v) => (max.value > 0 ? Math.max(1.5, ((v || 0) / max.value) * 30) : 1.5)
</script>

<style scoped>
.spark {
  display: block;
  width: 100%;
  height: 32px;
  margin-top: 6px;
}
.spark rect {
  fill: var(--tone-energy);
  opacity: 0.75;
}
</style>
