<template>
  <q-layout view="hHh Lpr lFf" class="app-layout">
    <!-- Soft "sky" backdrop behind the top of every page -->
    <div class="app-backdrop" aria-hidden="true">
      <div class="app-backdrop-glow app-backdrop-glow--1" />
      <div class="app-backdrop-glow app-backdrop-glow--2" />
    </div>

    <q-header class="app-header">
      <div class="app-container app-header-inner">
        <q-btn
          v-if="nav"
          flat
          round
          dense
          icon="menu"
          class="gt-xs header-icon-btn"
          aria-label="Open navigation"
          :aria-expanded="drawerOpen ? 'true' : 'false'"
          aria-controls="nav-drawer"
          @click="drawerOpen = true"
        />
        <router-link to="/" class="header-logo-link" aria-label="AirCon Monitor, dashboard">
          <AppLogo :show-text="!phone" />
        </router-link>

        <!-- Phones: page title + device beside the logo tile -->
        <div v-if="phone" class="header-titles">
          <div class="header-title">{{ route.meta.title }}</div>
          <div v-if="subtitle" class="header-sub">{{ subtitle }}</div>
        </div>
        <div v-else-if="subtitle" class="header-device">{{ subtitle }}</div>

        <q-space />

        <q-btn
          v-if="nav && !phone"
          flat
          no-caps
          dense
          icon="swap_horiz"
          class="header-btn"
          :label="$q.screen.gt.sm ? 'Change device' : undefined"
          aria-label="Change device"
          to="/devices"
        />
        <q-btn
          v-if="refreshAvailable"
          flat
          round
          dense
          icon="refresh"
          class="header-icon-btn header-refresh"
          :loading="refreshing"
          :aria-label="refreshLabel"
          @click="refresh"
        >
          <q-tooltip>{{ refreshLabel }}</q-tooltip>
        </q-btn>
        <ProfileMenu v-if="!(nav && phone)" class="q-ml-xs" />
      </div>
    </q-header>

    <!-- Navigation drawer (tablet / desktop; phones use the bottom tab bar) -->
    <q-drawer
      v-if="nav"
      id="nav-drawer"
      v-model="drawerOpen"
      side="left"
      overlay
      behavior="mobile"
      :width="300"
      class="nav-drawer"
    >
      <div class="nav-drawer-inner">
        <div class="nav-drawer-head">
          <AppLogo />
          <q-btn flat round dense icon="close" aria-label="Close navigation" class="header-icon-btn" @click="drawerOpen = false" />
        </div>

        <nav class="nav-list" aria-label="Sections">
          <div class="eyebrow nav-eyebrow">Menu</div>
          <router-link
            v-for="s in SECTIONS"
            :key="s.key"
            :to="s.to"
            class="nav-item"
            :class="{ 'nav-item--active': current === s.key }"
            :aria-current="current === s.key ? 'page' : undefined"
            @click="drawerOpen = false"
          >
            <span class="nav-item-icon"><q-icon :name="s.icon" size="20px" /></span>
            <span class="nav-item-text">
              <span class="nav-item-label">{{ s.label }}</span>
              <span class="nav-item-hint">{{ s.hint }}</span>
            </span>
            <span v-if="s.key === 'device' && needsAttention" class="attention-dot" aria-label="Needs attention" />
          </router-link>
        </nav>

      </div>
    </q-drawer>

    <!-- Phone: bottom tab bar -->
    <q-footer v-if="nav && phone" class="app-tabbar">
      <nav class="tabbar" aria-label="Sections">
        <router-link
          v-for="s in TAB_SECTIONS"
          :key="s.key"
          :to="s.to"
          class="tab"
          :class="{ 'tab--active': current === s.key, 'tab--ai': s.ai }"
          :aria-current="current === s.key ? 'page' : undefined"
        >
          <span class="tab-icon"><q-icon :name="s.icon" size="22px" /></span>
          <span class="tab-label">{{ s.short }}</span>
        </router-link>
        <button
          type="button"
          class="tab"
          :class="{ 'tab--active': moreActive }"
          :aria-expanded="moreOpen ? 'true' : 'false'"
          :aria-current="moreActive ? 'page' : undefined"
          @click="moreOpen = true"
        >
          <span class="tab-icon">
            <q-icon name="more_horiz" size="22px" />
            <span v-if="needsAttention" class="attention-dot tab-dot" aria-hidden="true" />
          </span>
          <span class="tab-label">More<span v-if="needsAttention" class="sr-only"> (needs attention)</span></span>
        </button>
      </nav>
    </q-footer>

    <!-- Phone: More sheet -->
    <q-dialog v-model="moreOpen" position="bottom" class="more-dialog">
      <div class="more-sheet" role="dialog" aria-label="More">
        <div class="more-grabber" aria-hidden="true" />
        <div class="more-title">More</div>
        <nav class="more-group" aria-label="More">
          <router-link
            v-for="it in moreItems"
            :key="it.key"
            :to="it.to"
            class="more-item"
            :aria-current="current === it.key ? 'page' : undefined"
            @click="moreOpen = false"
          >
            <span class="more-icon" :class="{ 'more-icon--on': current === it.key }"><q-icon :name="it.icon" size="20px" /></span>
            <span class="more-text">
              <span class="more-label">{{ it.label }}</span>
              <span class="more-hint">{{ it.hint }}</span>
            </span>
            <span v-if="it.dot" class="attention-dot" aria-label="Needs attention" />
            <q-icon name="chevron_right" size="18px" class="more-chevron" />
          </router-link>
        </nav>
        <div class="more-group more-row">
          <span class="more-label">Theme</span>
          <ThemeToggle with-text />
        </div>
        <div class="more-group more-row">
          <UserAvatar size="40px" />
          <span class="more-text">
            <span class="more-label">{{ name }}</span>
            <span class="more-hint">{{ email }}</span>
          </span>
          <q-btn flat no-caps dense color="negative" icon="logout" label="Sign out" class="more-signout" @click="onSignOut" />
        </div>
      </div>
    </q-dialog>

    <q-page-container class="app-page-container">
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useQuasar } from 'quasar'
import AppLogo from 'src/components/AppLogo.vue'
import ProfileMenu from 'src/components/ProfileMenu.vue'
import ThemeToggle from 'src/components/ThemeToggle.vue'
import UserAvatar from 'src/components/UserAvatar.vue'
import { useDeviceStore } from 'src/stores/deviceStore'
import { useAccount } from 'src/composables/useAccount'
import { useLgStatus } from 'src/composables/useLgStatus'
import { usePageRefreshState } from 'src/composables/usePageRefresh'
import { useNow } from 'src/composables/useNow'
import { fmtAgo } from 'src/lib/format'
import { MORE_SECTIONS, SECTIONS, TAB_SECTIONS } from 'src/config/sections'

const $q = useQuasar()
const route = useRoute()
const deviceStore = useDeviceStore()
const { name, email, signOut } = useAccount()
const { needsAttention } = useLgStatus()
const { available, refreshing, lastUpdated, refresh } = usePageRefreshState()
const now = useNow()

const drawerOpen = ref(false)
const moreOpen = ref(false)

const phone = computed(() => $q.screen.lt.sm)
/** Section navigation (drawer, tab bar). Off on the device picker and 404. */
const nav = computed(() => route.meta.nav !== false)
const current = computed(() => route.meta.section)

const device = computed(() => deviceStore.selectedDevice)
const subtitle = computed(() => {
  const d = device.value
  if (!d || !nav.value) return ''
  const second = d.model || d.type
  return second && second !== d.name ? `${d.name} · ${second}` : d.name
})

const refreshAvailable = computed(() => !!available.value)
const refreshLabel = computed(() =>
  lastUpdated.value ? `Refresh · updated ${fmtAgo(lastUpdated.value, now.value)}` : 'Refresh',
)

const moreActive = computed(
  () => current.value === 'settings' || MORE_SECTIONS.some((s) => s.key === current.value),
)
const moreItems = computed(() => [
  ...MORE_SECTIONS.map((s) => ({ ...s, dot: s.key === 'device' && needsAttention.value })),
  { key: 'settings', to: '/settings', label: 'Settings', hint: 'Theme, AI, account', icon: 'settings' },
  { key: 'change-device', to: '/devices', label: 'Change device', hint: 'Pick another aircon', icon: 'swap_horiz' },
])

function onSignOut() {
  moreOpen.value = false
  signOut()
}
</script>

<style scoped>
.app-layout {
  position: relative;
  background: var(--app-page);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
.attention-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f59e0b;
  flex-shrink: 0;
}

/* ---- Backdrop ---- */
.app-backdrop {
  position: absolute;
  inset: 0 0 auto 0;
  height: 480px;
  overflow: hidden;
  pointer-events: none;
  background: linear-gradient(180deg, var(--app-page-top) 0%, var(--app-page-mid) 45%, var(--app-page) 100%);
}
.app-backdrop-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(64px);
}
.app-backdrop-glow--1 {
  width: 384px;
  height: 384px;
  right: -96px;
  top: -128px;
  background: var(--app-glow-1);
}
.app-backdrop-glow--2 {
  width: 320px;
  height: 320px;
  left: -96px;
  top: 40px;
  background: var(--app-glow-2);
}
.app-page-container {
  position: relative;
}

/* ---- Header ---- */
.app-header {
  background: var(--app-header);
  color: var(--app-ink);
  border-bottom: 1px solid var(--app-border);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
}
.app-header-inner {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 56px;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
}
@media (min-width: 600px) {
  .app-header-inner {
    height: 64px;
  }
}
.header-logo-link {
  text-decoration: none;
  color: inherit;
  border-radius: 12px;
  flex-shrink: 0;
}
.header-titles {
  min-width: 0;
  line-height: 1.2;
  margin-left: 2px;
}
.header-title {
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--app-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.header-sub {
  font-size: 11px;
  color: var(--app-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.header-device {
  margin-left: 6px;
  padding-left: 14px;
  border-left: 1px solid var(--app-border-strong);
  font-size: 12.5px;
  color: var(--app-muted);
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.header-icon-btn {
  color: var(--app-muted);
}
.header-icon-btn:first-child {
  margin-left: -6px;
}
.header-btn {
  color: var(--app-muted);
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 12px;
}
.header-btn:hover,
.header-icon-btn:hover {
  color: var(--app-ink);
}

/* ---- Drawer ---- */
.nav-drawer-inner {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.nav-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 64px;
  flex-shrink: 0;
  padding: 0 14px 0 20px;
  border-bottom: 1px solid var(--app-border);
}
.nav-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  flex: 1;
  overflow-y: auto;
}
.nav-eyebrow {
  padding: 8px 12px 4px;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 16px;
  color: var(--app-muted);
  text-decoration: none;
  font-size: 14px;
  font-weight: 550;
  transition: background 0.15s, color 0.15s;
}
.nav-item:hover {
  background: var(--app-surface-2);
  color: var(--app-ink);
}
.nav-item-icon {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--app-surface-3);
  color: var(--app-muted);
  transition: background 0.15s, color 0.15s;
}
.nav-item-text {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  line-height: 1.25;
}
.nav-item-label {
  color: var(--app-ink);
}
.nav-item-hint {
  font-size: 12px;
  font-weight: 400;
  color: var(--app-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nav-item--active {
  background: var(--tone-energy-bg);
  box-shadow: inset 0 0 0 1px var(--app-border);
}
.nav-item--active .nav-item-icon {
  color: #fff;
  background: linear-gradient(135deg, #38bdf8, #2563eb);
  box-shadow: 0 6px 14px -4px rgba(37, 99, 235, 0.45);
}
.nav-item--active .nav-item-label {
  font-weight: 650;
}

/* ---- Bottom tab bar (phones): floating dock ---- */
.app-tabbar {
  background: transparent;
  color: var(--app-ink);
  padding: 0 12px calc(10px + env(safe-area-inset-bottom));
  pointer-events: none;
}
/* Soft fade so page content melts into the dock instead of cutting off. */
.app-tabbar::before {
  content: '';
  position: absolute;
  inset: -24px 0 0 0;
  background: linear-gradient(to top, var(--app-page) 35%, transparent);
  pointer-events: none;
}
.tabbar {
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 2px;
  padding: 6px;
  border-radius: 24px;
  background: var(--app-dock);
  border: 1px solid var(--app-border);
  box-shadow: 0 1px 2px var(--app-shadow-sm), 0 18px 40px -12px var(--app-shadow);
  backdrop-filter: blur(20px) saturate(1.5);
  -webkit-backdrop-filter: blur(20px) saturate(1.5);
  pointer-events: auto;
}
.tab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 56px;
  padding: 6px 0 5px;
  border: 0;
  border-radius: 18px;
  background: transparent;
  font: inherit;
  cursor: pointer;
  text-decoration: none;
  color: var(--app-faint);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.01em;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.2s, transform 0.15s var(--ease-out);
}
.tab:active {
  transform: scale(0.94);
}
.tab-icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 30px;
  border-radius: 12px;
  transition: background 0.25s var(--ease-out), color 0.25s, box-shadow 0.25s, width 0.25s var(--ease-out);
}
.tab-icon :deep(.q-icon) {
  transition: font-variation-settings 0.25s;
}
.tab-dot {
  position: absolute;
  top: 2px;
  right: 6px;
  box-shadow: 0 0 0 2px var(--app-surface);
}
.tab-label {
  line-height: 1;
}
.tab--active {
  color: var(--app-primary-ink);
}
.tab--active .tab-icon {
  width: 48px;
  color: #fff;
  background: linear-gradient(135deg, #38bdf8, #2563eb);
  box-shadow: 0 6px 14px -4px rgba(37, 99, 235, 0.55);
}
.tab--active .tab-icon :deep(.q-icon) {
  font-variation-settings: 'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24;
}
.tab--active .tab-label {
  font-weight: 700;
}
.tab--ai.tab--active {
  color: var(--tone-ai);
}
.tab--ai.tab--active .tab-icon {
  background: linear-gradient(135deg, #a78bfa, #7c3aed);
  box-shadow: 0 6px 14px -4px rgba(124, 58, 237, 0.55);
}

/* ---- More sheet ---- */
.more-sheet {
  width: 100vw;
  max-width: 560px;
  padding: 8px 16px calc(16px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--app-surface);
  color: var(--app-ink);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.more-grabber {
  width: 40px;
  height: 4px;
  border-radius: 4px;
  margin: 4px auto 0;
  background: var(--app-border-strong);
}
.more-title {
  font-size: 16px;
  font-weight: 700;
  padding: 0 4px;
}
.more-group {
  border-radius: 18px;
  background: var(--app-surface-2);
  border: 1px solid var(--app-border);
  overflow: hidden;
}
.more-item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 10px 14px;
  color: inherit;
  text-decoration: none;
}
.more-item + .more-item {
  border-top: 1px solid var(--app-border);
}
.more-item:active {
  background: var(--app-surface-3);
}
.more-icon {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--app-surface);
  color: var(--app-muted);
  border: 1px solid var(--app-border);
}
.more-icon--on {
  color: #fff;
  border-color: transparent;
  background: linear-gradient(135deg, #38bdf8, #2563eb);
}
.more-text {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  line-height: 1.25;
}
.more-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--app-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.more-hint {
  font-size: 12px;
  color: var(--app-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.more-chevron {
  color: var(--app-faint);
}
.more-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 56px;
  padding: 10px 14px;
}
.more-row > .more-label {
  flex-shrink: 0;
}
.more-signout {
  font-weight: 600;
}
</style>
