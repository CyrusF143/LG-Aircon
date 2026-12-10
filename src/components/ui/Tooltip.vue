<script setup>
import { TooltipArrow, TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui'

/**
 * Hover/focus hint. The default slot is the trigger (rendered as-is).
 * Needs <TooltipProvider> higher up (App.vue).
 */
defineProps({
  content: { type: String, required: true },
  side: { type: String, default: 'top' },
})
</script>

<template>
  <TooltipRoot :delay-duration="300">
    <TooltipTrigger as-child>
      <slot />
    </TooltipTrigger>
    <TooltipPortal>
      <TooltipContent
        :side="side"
        :side-offset="6"
        class="z-50 max-w-64 rounded-lg bg-tooltip px-2.5 py-1.5 text-xs font-medium text-white shadow-lg data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in data-[state=closed]:animate-out data-[state=closed]:fade-out"
      >
        {{ content }}
        <TooltipArrow class="fill-tooltip" :width="10" :height="5" />
      </TooltipContent>
    </TooltipPortal>
  </TooltipRoot>
</template>
