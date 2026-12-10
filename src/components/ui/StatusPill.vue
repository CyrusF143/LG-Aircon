<template>
  <span class="pill" :class="`tone-${tone}`">
    <span v-if="dot" class="pill-dot" :class="{ pulse }" aria-hidden="true" />
    <q-icon v-else-if="icon" :name="icon" size="14px" />
    {{ label }}
  </span>
</template>

<script setup>
// Small rounded status label. Always has text, so status never relies on colour alone.
defineProps({
  label: { type: String, required: true },
  /** positive | negative | warning | neutral | energy | ai */
  tone: { type: String, default: 'neutral' },
  icon: { type: String, default: '' },
  dot: { type: Boolean, default: false },
  pulse: { type: Boolean, default: false },
})
</script>

<style scoped>
.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  color: var(--c);
  background: var(--bg);
}
.pill-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}
.pill-dot.pulse {
  animation: pill-pulse 1.8s ease-out infinite;
}
@keyframes pill-pulse {
  0% { box-shadow: 0 0 0 0 currentColor; }
  70% { box-shadow: 0 0 0 6px transparent; }
  100% { box-shadow: 0 0 0 0 transparent; }
}
.tone-positive { --c: var(--tone-positive); --bg: var(--tone-positive-bg); }
.tone-negative { --c: var(--tone-negative); --bg: var(--tone-negative-bg); }
.tone-warning { --c: var(--tone-warning); --bg: var(--tone-warning-bg); }
.tone-neutral { --c: var(--tone-neutral); --bg: var(--tone-neutral-bg); }
.tone-energy { --c: var(--tone-energy); --bg: var(--tone-energy-bg); }
.tone-ai { --c: var(--tone-ai); --bg: var(--tone-ai-bg); }
</style>
