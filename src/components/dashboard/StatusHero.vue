<template>
  <section class="app-panel hero" :class="{ 'hero--on': on }" aria-labelledby="hero-title">
    <div class="hero-glow" aria-hidden="true" />

    <div class="hero-head">
      <span class="hero-mark" aria-hidden="true"><q-icon name="ac_unit" size="24px" /></span>
      <div class="hero-titles">
        <div class="hero-title-row">
          <h1 id="hero-title" class="hero-title">{{ device.name }}</h1>
          <StatusPill v-if="pill" :tone="pill.tone" :label="pill.label" dot :pulse="!!pill.pulse" />
          <q-skeleton v-else-if="loading" type="QChip" width="80px" height="24px" />
        </div>
        <p class="hero-sub">{{ subtitle }}</p>
      </div>
    </div>

    <!-- Error without any state yet -->
    <div v-if="error && !state" class="hero-error" role="alert">
      <q-icon name="error" size="20px" />
      <div class="hero-error-text">
        <div class="hero-error-title">
          {{ error.kind === 'auth' ? 'LG ThinQ rejected your token' : "Couldn't get the aircon's status" }}
        </div>
        <div>{{ error.kind === 'auth' ? 'Add a new Personal Access Token to see live status.' : error.message }}</div>
      </div>
      <q-btn
        v-if="error.kind === 'auth'"
        unelevated
        no-caps
        color="primary"
        icon="key"
        label="Update token"
        to="/settings?tab=lg"
      />
      <q-btn v-else flat no-caps color="primary" icon="refresh" label="Try again" :loading="loading" @click="$emit('retry')" />
    </div>

    <!-- Loading -->
    <div v-else-if="!state" class="hero-loading" aria-busy="true" aria-label="Loading status">
      <q-skeleton type="rect" width="190px" height="48px" />
      <div class="row q-gutter-sm">
        <q-skeleton v-for="i in 3" :key="i" type="rect" width="110px" height="52px" class="rounded-borders" />
      </div>
    </div>

    <template v-else>
      <div class="hero-body">
      <div class="hero-temps">
        <div>
          <div class="hero-label">Room now</div>
          <div class="hero-room tabular">
            {{ state.current == null ? '—' : fmtNumber(state.current, Number.isInteger(state.current) ? 0 : 1)
            }}<span class="hero-room-unit">°{{ state.unit }}</span>
          </div>
        </div>
        <div class="hero-set">
          <div class="hero-label">Set to</div>
          <div class="hero-target tabular">
            <q-icon name="thermostat" size="22px" />{{ fmtTemp(state.target, state.unit) }}
          </div>
        </div>
      </div>

      <dl v-if="chips.length" class="hero-chips">
        <div v-for="c in chips" :key="c.label" class="hero-chip">
          <q-icon :name="c.icon" size="18px" />
          <div>
            <dt>{{ c.label }}</dt>
            <dd>{{ c.value }}</dd>
          </div>
        </div>
      </dl>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import StatusPill from 'src/components/ui/StatusPill.vue'
import { useNow } from 'src/composables/useNow'
import { fmtAgo, fmtNumber, fmtTemp } from 'src/lib/format'

/** The selected aircon right now: power, temperatures, mode, fan. */
const props = defineProps({
  device: { type: Object, required: true },
  /** describeState() result, or null while loading / on error. */
  state: { type: Object, default: null },
  pill: { type: Object, default: null },
  loading: Boolean,
  error: { type: Object, default: null },
  updatedAt: { type: Number, default: null },
})
defineEmits(['retry'])

const now = useNow()
const on = computed(() => props.state?.power === true)
const subtitle = computed(() =>
  [props.device.model || props.device.type, props.updatedAt ? `Updated ${fmtAgo(props.updatedAt, now.value)}` : '']
    .filter(Boolean)
    .join(' · '),
)
const chips = computed(() => {
  const s = props.state
  if (!s) return []
  return [
    s.mode && { icon: 'ac_unit', label: 'Mode', value: s.mode },
    s.fan && { icon: 'mode_fan', label: 'Fan', value: s.fanStep ? `${s.fan} · ${s.fanStep}` : s.fan },
    s.runState && { icon: 'air', label: 'State', value: s.runState },
    s.display != null && { icon: 'lightbulb', label: 'Display', value: s.display ? 'On' : 'Off' },
  ].filter(Boolean)
})
</script>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
@media (min-width: 600px) {
  .hero {
    padding: 18px 20px;
  }
}
.hero-glow {
  position: absolute;
  right: -64px;
  top: -80px;
  width: 288px;
  height: 288px;
  border-radius: 50%;
  background: rgba(125, 211, 252, 0.4);
  filter: blur(64px);
  opacity: 0;
  transition: opacity 0.7s;
  pointer-events: none;
}
.hero--on .hero-glow {
  opacity: 1;
}
body.body--dark .hero-glow {
  background: rgba(125, 211, 252, 0.15);
}
.hero-head {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
}
.hero-mark {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: #cbd5e1;
  transition: background 0.3s, box-shadow 0.3s;
}
body.body--dark .hero:not(.hero--on) .hero-mark {
  background: #334155;
}
.hero--on .hero-mark {
  background: linear-gradient(135deg, #38bdf8, #2563eb);
  box-shadow: 0 8px 18px -6px rgba(37, 99, 235, 0.5);
}
.hero--on .hero-mark .q-icon {
  animation: hero-spin 12s linear infinite;
}
@keyframes hero-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .hero--on .hero-mark .q-icon {
    animation: none;
  }
}
.hero-titles {
  min-width: 0;
  flex: 1;
}
.hero-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.hero-title {
  margin: 0;
  font-size: 18px;
  line-height: 1.25;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--app-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (min-width: 600px) {
  .hero-title {
    font-size: 20px;
  }
}
.hero-sub {
  margin: 1px 0 0;
  font-size: 12.5px;
  color: var(--app-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hero-error {
  position: relative;
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 10px 12px;
  padding: 14px;
  border-radius: var(--radius-md);
  background: var(--tone-negative-bg);
  color: var(--app-ink);
  font-size: 13.5px;
}
.hero-error > .q-icon {
  color: var(--tone-negative);
}
.hero-error-text {
  flex: 1;
  min-width: 180px;
}
.hero-error-title {
  font-weight: 650;
}
.hero-loading {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.hero-body {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 24px;
}
.hero-temps {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 8px 28px;
}
.hero-label {
  font-size: 11.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--app-muted);
}
.hero-room {
  margin-top: 2px;
  font-size: 40px;
  line-height: 1;
  font-weight: 650;
  letter-spacing: -0.03em;
  color: var(--app-ink);
}
.hero-room-unit {
  margin-left: 4px;
  font-size: 20px;
  font-weight: 500;
  color: var(--app-faint);
}
.hero-set {
  padding-bottom: 4px;
}
.hero-target {
  margin-top: 4px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 21px;
  font-weight: 650;
  color: var(--app-primary-ink);
}
.hero-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
}
.hero-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 12px;
  background: var(--app-surface-2);
  border: 1px solid var(--app-border);
}
.hero-chip .q-icon {
  color: var(--app-faint);
}
.hero-chip dt {
  font-size: 11px;
  color: var(--app-muted);
  line-height: 1.2;
}
.hero-chip dd {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--app-ink);
  line-height: 1.3;
}
</style>
