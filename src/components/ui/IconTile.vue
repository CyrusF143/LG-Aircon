<template>
  <div class="icon-tile" :class="[`tone-${tone}`, `size-${size}`]" aria-hidden="true">
    <q-icon :name="icon" />
  </div>
</template>

<script setup>
// Rounded square with a tinted background behind an icon.
defineProps({
  icon: { type: String, required: true },
  /** energy | cost | peak | temp | ai | neutral | positive | negative | warning | brand */
  tone: { type: String, default: 'energy' },
  /** sm (32) | md (40) | lg (48) */
  size: { type: String, default: 'md' },
})
</script>

<style scoped>
.icon-tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--tone-c);
  background: var(--tone-bg);
}
.size-sm { width: 32px; height: 32px; border-radius: 10px; font-size: 18px; }
.size-md { width: 40px; height: 40px; border-radius: 12px; font-size: 22px; }
.size-lg { width: 48px; height: 48px; border-radius: 14px; font-size: 26px; }

.tone-energy { --tone-c: var(--tone-energy); --tone-bg: var(--tone-energy-bg); }
.tone-cost { --tone-c: var(--tone-cost); --tone-bg: var(--tone-cost-bg); }
.tone-peak { --tone-c: var(--tone-peak); --tone-bg: var(--tone-peak-bg); }
.tone-temp { --tone-c: var(--tone-temp); --tone-bg: var(--tone-temp-bg); }
.tone-ai { --tone-c: var(--tone-ai); --tone-bg: var(--tone-ai-bg); }
.tone-neutral { --tone-c: var(--tone-neutral); --tone-bg: var(--tone-neutral-bg); }
.tone-positive { --tone-c: var(--tone-positive); --tone-bg: var(--tone-positive-bg); }
.tone-negative { --tone-c: var(--tone-negative); --tone-bg: var(--tone-negative-bg); }
.tone-warning { --tone-c: var(--tone-warning); --tone-bg: var(--tone-warning-bg); }
/* Same colours as the grid / solar parts of the energy bars. */
.tone-grid { --tone-c: #db2777; --tone-bg: rgba(219, 39, 119, 0.12); }
.tone-solar { --tone-c: #d97706; --tone-bg: rgba(245, 158, 11, 0.16); }
.tone-brand {
  --tone-c: #fff;
  --tone-bg: linear-gradient(135deg, #38bdf8, #2563eb);
  box-shadow: 0 6px 14px -4px rgba(37, 99, 235, 0.45);
}
.tone-brand-ai {
  --tone-c: #fff;
  --tone-bg: linear-gradient(135deg, #a78bfa, #7c3aed);
  box-shadow: 0 6px 14px -4px rgba(124, 58, 237, 0.45);
}
</style>
