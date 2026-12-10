<template>
  <component :is="tag" class="app-panel panel" :class="[`pad-${padding}`, { 'panel--clickable': clickable }]">
    <header v-if="title || $slots.header || $slots.actions" class="panel-header">
      <slot name="header">
        <div class="panel-heading">
          <IconTile v-if="icon" :icon="icon" :tone="tone" size="sm" />
          <div class="panel-titles">
            <h2 class="panel-title">{{ title }}</h2>
            <p v-if="caption" class="panel-caption">{{ caption }}</p>
          </div>
        </div>
      </slot>
      <div v-if="$slots.actions" class="panel-actions">
        <slot name="actions" />
      </div>
    </header>
    <slot />
  </component>
</template>

<script setup>
import IconTile from './IconTile.vue'

// Standard surface for page content.
defineProps({
  title: { type: String, default: '' },
  caption: { type: String, default: '' },
  icon: { type: String, default: '' },
  tone: { type: String, default: 'energy' },
  /** none | sm | md | lg */
  padding: { type: String, default: 'md' },
  tag: { type: String, default: 'section' },
  clickable: { type: Boolean, default: false },
})
</script>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.pad-none { padding: 0; }
.pad-sm { padding: 14px; }
.pad-md { padding: 18px; }
.pad-lg { padding: 24px; }
@media (min-width: 600px) {
  .pad-md { padding: 22px; }
  .pad-lg { padding: 28px; }
}
.panel--clickable {
  cursor: pointer;
  transition: transform 0.2s var(--ease-out), box-shadow 0.2s var(--ease-out), border-color 0.2s;
}
.panel--clickable:hover {
  transform: translateY(-2px);
  box-shadow: var(--panel-shadow-hover);
  border-color: var(--app-border-strong);
}
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.panel-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.panel-titles {
  min-width: 0;
}
.panel-title {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.3;
  letter-spacing: -0.01em;
  color: var(--app-ink);
}
.panel-caption {
  margin: 2px 0 0;
  font-size: 12.5px;
  line-height: 1.35;
  color: var(--app-muted);
}
.panel-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
