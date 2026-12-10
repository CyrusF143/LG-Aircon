<template>
  <q-btn round flat padding="2px" class="profile-btn" aria-label="Account menu">
    <UserAvatar size="34px" />
    <span v-if="needsAttention" class="profile-dot" aria-hidden="true" />

    <q-menu anchor="bottom right" self="top right" :offset="[0, 8]" class="profile-menu">
      <div class="profile-head">
        <UserAvatar size="40px" />
        <div class="profile-who">
          <div class="profile-name">{{ name }}</div>
          <div v-if="email && email !== name" class="profile-email">{{ email }}</div>
        </div>
      </div>
      <q-separator />
      <q-list class="q-pa-xs">
        <q-item clickable v-close-popup to="/device">
          <q-item-section avatar><q-icon name="mode_fan" /></q-item-section>
          <q-item-section>Device &amp; LG account</q-item-section>
          <q-item-section v-if="needsAttention" side><span class="profile-dot profile-dot--inline" aria-label="Needs attention" /></q-item-section>
        </q-item>
        <q-item clickable v-close-popup to="/settings">
          <q-item-section avatar><q-icon name="settings" /></q-item-section>
          <q-item-section>Settings</q-item-section>
        </q-item>
        <div class="profile-theme">
          <q-icon name="contrast" size="24px" class="profile-theme-icon" />
          <span class="profile-theme-label">Theme</span>
          <ThemeToggle />
        </div>
        <q-separator class="q-my-xs" />
        <q-item clickable v-close-popup class="text-negative" @click="signOut">
          <q-item-section avatar><q-icon name="logout" color="negative" /></q-item-section>
          <q-item-section>Sign out</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-btn>
</template>

<script setup>
import UserAvatar from 'src/components/UserAvatar.vue'
import ThemeToggle from 'src/components/ThemeToggle.vue'
import { useAccount } from 'src/composables/useAccount'
import { useLgStatus } from 'src/composables/useLgStatus'

// Header account menu (tablet and up). Phones use the More sheet instead.
const { name, email, signOut } = useAccount()
const { needsAttention } = useLgStatus()
</script>

<style scoped>
.profile-theme {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 48px;
  padding: 4px 12px 4px 16px;
}
.profile-theme-icon {
  color: var(--app-muted);
}
.profile-theme-label {
  flex: 1;
  margin-left: 16px;
  color: var(--app-ink);
}
.profile-btn {
  position: relative;
}
.profile-dot {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 0 2px var(--app-surface);
}
.profile-dot--inline {
  position: static;
  display: inline-block;
  width: 8px;
  height: 8px;
  box-shadow: none;
}
.profile-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  min-width: 260px;
}
.profile-who {
  min-width: 0;
}
.profile-name {
  font-weight: 650;
  color: var(--app-ink);
}
.profile-email {
  font-size: 12.5px;
  color: var(--app-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 190px;
}
</style>
