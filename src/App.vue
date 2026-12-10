<template>
  <TooltipProvider :delay-duration="300">
    <router-view />
    <Toaster />
  </TooltipProvider>
</template>

<script setup>
import { TooltipProvider } from 'reka-ui'
import Toaster from 'src/components/ui/Toaster.vue'
import { useTheme } from 'src/composables/useTheme'

useTheme()
</script>
