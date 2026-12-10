<template>
  <router-link :to="to" class="app-panel shortcut">
    <div class="shortcut-top">
      <span class="shortcut-label">
        <IconTile :icon="icon" :tone="tone" size="sm" />
        {{ label }}
      </span>
      <q-icon name="arrow_outward" size="18px" class="shortcut-arrow" />
    </div>
    <template v-if="loading">
      <q-skeleton type="text" width="110px" height="32px" />
      <q-skeleton type="text" width="150px" />
    </template>
    <template v-else>
      <NumberFigure v-if="value" :value="value" :unit="unit" size="md" />
      <p v-if="caption" class="shortcut-caption">{{ caption }}</p>
      <slot />
    </template>
  </router-link>
</template>

<script setup>
import IconTile from 'src/components/ui/IconTile.vue'
import NumberFigure from 'src/components/ui/NumberFigure.vue'

/** A tile that links to another section, with an optional figure. */
defineProps({
  to: { type: [String, Object], required: true },
  label: { type: String, required: true },
  icon: { type: String, required: true },
  tone: { type: String, default: 'energy' },
  value: { type: String, default: '' },
  unit: { type: String, default: '' },
  caption: { type: String, default: '' },
  loading: Boolean,
})
</script>

<style scoped>
.shortcut {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  color: inherit;
  text-decoration: none;
  transition: transform 0.2s var(--ease-out), box-shadow 0.2s var(--ease-out), border-color 0.2s;
}
@media (min-width: 600px) {
  .shortcut {
    padding: 16px 18px;
  }
}
.shortcut:hover {
  transform: translateY(-2px);
  box-shadow: var(--panel-shadow-hover);
  border-color: var(--app-border-strong);
}
.shortcut-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.shortcut-label {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--app-muted);
}
.shortcut-arrow {
  color: var(--app-faint);
  transition: color 0.15s, transform 0.15s;
}
.shortcut:hover .shortcut-arrow {
  color: var(--app-primary-ink);
  transform: translate(1px, -1px);
}
.shortcut-caption {
  margin: 0;
  font-size: 12.5px;
  color: var(--app-muted);
}
</style>
