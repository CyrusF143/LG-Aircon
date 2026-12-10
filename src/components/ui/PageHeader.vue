<template>
  <div class="page-header">
    <div class="page-header-main">
      <q-btn
        v-if="back"
        flat
        round
        dense
        icon="arrow_back"
        class="page-back"
        aria-label="Back"
        @click="$emit('back')"
      />
      <div class="page-titles">
        <div class="page-title-row">
          <h1 class="page-title">{{ title }}</h1>
          <slot name="status" />
        </div>
        <p v-if="subtitle || $slots.subtitle" class="page-subtitle">
          <slot name="subtitle">{{ subtitle }}</slot>
        </p>
      </div>
    </div>
    <div v-if="$slots.actions" class="page-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup>
// Title row at the top of each page, with action buttons on the right.
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  back: { type: Boolean, default: false },
})
defineEmits(['back'])
</script>

<style scoped>
.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
.page-header-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.page-back {
  margin-left: -6px;
  color: var(--app-muted);
}
.page-titles {
  min-width: 0;
}
.page-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.page-title {
  margin: 0;
  font-size: 22px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--app-ink);
}
.page-subtitle {
  margin: 4px 0 0;
  font-size: 13.5px;
  color: var(--app-muted);
}
.page-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
@media (min-width: 600px) {
  .page-title {
    font-size: 26px;
  }
}
</style>
