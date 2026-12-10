<template>
  <div class="app-panel stat-tile" :class="{ compact }">
    <div class="stat-top">
      <span class="stat-label">{{ label }}</span>
      <IconTile v-if="icon" :icon="icon" :tone="tone" size="sm" />
    </div>
    <template v-if="loading">
      <q-skeleton type="text" width="70%" height="34px" />
      <q-skeleton type="text" width="45%" />
    </template>
    <template v-else>
      <div class="stat-value">
        <slot name="value">
          <NumberFigure :value="value" :unit="unit" :size="compact ? 'md' : 'lg'" />
        </slot>
      </div>
      <div v-if="caption || $slots.caption" class="stat-caption">
        <slot name="caption">{{ caption }}</slot>
      </div>
    </template>
  </div>
</template>

<script setup>
import IconTile from './IconTile.vue'
import NumberFigure from './NumberFigure.vue'

// KPI tile: label + icon, big number, caption.
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '—' },
  unit: { type: String, default: '' },
  caption: { type: String, default: '' },
  icon: { type: String, default: '' },
  tone: { type: String, default: 'energy' },
  loading: { type: Boolean, default: false },
  compact: { type: Boolean, default: false },
})
</script>

<style scoped>
.stat-tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px;
  border-radius: 20px;
  min-width: 0;
}
.stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.stat-label {
  font-size: 13px;
  font-weight: 550;
  color: var(--app-muted);
}
.stat-value {
  min-width: 0;
}
/* Two tiles per row on phones: keep big numbers inside the tile. */
@media (max-width: 599px) {
  .stat-tile {
    padding: 14px;
  }
  .stat-value :deep(.figure) {
    font-size: 22px;
    flex-wrap: wrap;
    white-space: normal;
  }
}
.stat-caption {
  font-size: 12.5px;
  color: var(--app-muted);
}
.compact {
  padding: 14px 16px;
}
</style>
