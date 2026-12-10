<template>
  <q-card class="dialog-shell" :style="cardStyle">
    <header class="dialog-head">
      <IconTile v-if="icon" :icon="icon" :tone="tone" size="md" />
      <div class="dialog-titles">
        <div class="dialog-title">{{ title }}</div>
        <div v-if="subtitle || $slots.subtitle" class="dialog-subtitle">
          <slot name="subtitle">{{ subtitle }}</slot>
        </div>
      </div>
      <q-btn v-if="closable" flat round dense icon="close" aria-label="Close" class="dialog-close" v-close-popup />
    </header>
    <slot name="top" />
    <div class="dialog-body" :class="{ 'no-pad': noPadding }">
      <slot />
    </div>
    <footer v-if="$slots.actions" class="dialog-actions">
      <slot name="actions" />
    </footer>
  </q-card>
</template>

<script setup>
import { computed } from 'vue'
import { useQuasar } from 'quasar'
import IconTile from './IconTile.vue'

// Card used inside every q-dialog: icon + title header, scrolling body, action footer.
// Full screen on phones when the parent q-dialog is :maximized="$q.screen.lt.sm";
// with `popup`, a centred card on phones too.
const props = defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  icon: { type: String, default: '' },
  tone: { type: String, default: 'energy' },
  width: { type: String, default: '460px' },
  closable: { type: Boolean, default: true },
  noPadding: { type: Boolean, default: false },
  /** Stay a centred card on phones (the parent q-dialog is not maximized). */
  popup: { type: Boolean, default: false },
})

const $q = useQuasar()
const cardStyle = computed(() =>
  $q.screen.lt.sm && !props.popup ? {} : { width: props.width, maxWidth: '94vw', maxHeight: '86vh' },
)
</script>

<style scoped>
.dialog-shell {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.dialog-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 18px 14px 22px;
}
.dialog-titles {
  flex: 1;
  min-width: 0;
}
.dialog-title {
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--app-ink);
}
.dialog-subtitle {
  font-size: 13px;
  color: var(--app-muted);
  margin-top: 1px;
}
.dialog-close {
  color: var(--app-muted);
  align-self: flex-start;
}
.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 6px 22px 20px;
}
.dialog-body.no-pad {
  padding: 0;
}
.dialog-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 14px 22px 18px;
  border-top: 1px solid var(--app-border);
  background: var(--app-surface-2);
}
@media (max-width: 599px) {
  .dialog-actions {
    padding-bottom: calc(18px + env(safe-area-inset-bottom));
  }
  .dialog-actions :deep(.q-btn) {
    flex: 1;
  }
}
</style>
