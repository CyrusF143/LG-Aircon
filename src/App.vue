<template>
  <TooltipProvider :delay-duration="300">
    <router-view />
    <Toaster />
  </TooltipProvider>
</template>

<script setup>
import { watch } from 'vue'
import { useRoute } from 'vue-router'
import { TooltipProvider } from 'reka-ui'
import Toaster from 'src/components/ui/Toaster.vue'
import { useTheme } from 'src/composables/useTheme'

// Dark mode only on redesigned routes (meta.newUi); legacy Quasar pages stay light.
const route = useRoute()
const { setEnabled } = useTheme()
watch(() => route.meta.newUi, setEnabled, { immediate: true })
</script>
