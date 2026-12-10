<script setup>
import AppShell from 'src/components/layout/AppShell.vue'
</script>

<template>
  <router-view v-slot="{ Component, route }">
    <AppShell :fill="!!route.meta.fill" :nav="route.meta.nav !== false">
      <component :is="Component" :key="route.path" />
    </AppShell>
  </router-view>
</template>
