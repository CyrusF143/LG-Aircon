<template>
  <div class="empty" :class="{ compact }" :role="tone === 'negative' ? 'alert' : undefined">
    <IconTile :icon="icon" :tone="tone" size="lg" />
    <div class="empty-title">{{ title }}</div>
    <div v-if="text" class="empty-text">{{ text }}</div>
    <div v-if="$slots.default" class="empty-action">
      <slot />
    </div>
  </div>
</template>

<script setup>
import IconTile from './IconTile.vue'

// Empty / error / waiting message with an optional action (default slot).
defineProps({
  icon: { type: String, default: 'inbox' },
  title: { type: String, required: true },
  text: { type: String, default: '' },
  tone: { type: String, default: 'energy' },
  compact: { type: Boolean, default: false },
})
</script>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 56px 20px;
  gap: 6px;
}
.empty.compact {
  padding: 32px 16px;
}
.empty-title {
  margin-top: 10px;
  font-size: 16px;
  font-weight: 650;
  color: var(--app-ink);
}
.empty-text {
  max-width: 340px;
  font-size: 13.5px;
  color: var(--app-muted);
}
.empty-action {
  margin-top: 14px;
}
</style>
