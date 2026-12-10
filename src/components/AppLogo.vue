<template>
  <div class="logo" :class="[`logo--${size}`, { 'logo--light': light }]">
    <div class="logo-mark" aria-hidden="true">
      <q-icon name="ac_unit" />
    </div>
    <div v-if="showText" class="logo-name">AirCon <span>Monitor</span></div>
  </div>
</template>

<script setup>
// App mark + name. `light`: white text for dark backgrounds (sign-in panel).
defineProps({
  showText: { type: Boolean, default: true },
  light: { type: Boolean, default: false },
  /** md | lg */
  size: { type: String, default: 'md' },
})
</script>

<style scoped>
.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.logo-mark {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  color: #fff;
  background: linear-gradient(135deg, #38bdf8 0%, #2563eb 100%);
  box-shadow: 0 6px 14px -4px rgba(37, 99, 235, 0.5);
}
.logo-name {
  font-size: 16px;
  font-weight: 750;
  letter-spacing: -0.02em;
  color: var(--app-ink);
  white-space: nowrap;
}
.logo-name span {
  color: var(--app-primary-ink);
}
.logo--lg .logo-mark {
  width: 44px;
  height: 44px;
  font-size: 24px;
  border-radius: 14px;
}
.logo--lg .logo-name {
  font-size: 20px;
}
.logo--light .logo-name {
  color: #fff;
}
.logo--light .logo-name span {
  color: #7dd3fc;
}
</style>
