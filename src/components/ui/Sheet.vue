<script setup>
import { computed } from 'vue'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  VisuallyHidden,
} from 'reka-ui'
import { X } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'

/**
 * Panel that slides in from an edge: `bottom` (phone "More" sheet, filters),
 * `left` (nav drawer) or `right` (chat history rail).
 * Slots: default, header (replaces the title row).
 */
const open = defineModel('open', { type: Boolean, default: false })
const props = defineProps({
  side: { type: String, default: 'bottom' },
  title: { type: String, required: true },
  /** Hide the visible title row (the title is still read by screen readers). */
  hideTitle: Boolean,
  description: { type: String, default: '' },
  class: { type: [String, Array, Object], default: '' },
})

const SIDES = {
  bottom:
    'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-3xl pb-[env(safe-area-inset-bottom)] data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom',
  left: 'inset-y-0 left-0 h-dvh w-80 max-w-[85vw] data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left',
  right:
    'inset-y-0 right-0 h-dvh w-96 max-w-[90vw] data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right',
}
const sideClass = computed(() => SIDES[props.side] || SIDES.bottom)
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay
        class="fixed inset-0 z-50 bg-tooltip/25 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=open]:animate-in data-[state=open]:fade-in"
      />
      <!-- No description: tell reka-ui so the content isn't described by a missing element (and it doesn't warn). -->
      <DialogContent
        v-bind="description ? {} : { 'aria-describedby': undefined }"
        :class="
          cn(
            'fixed z-50 flex flex-col bg-surface text-ink shadow-2xl shadow-shade/25 outline-none duration-300 data-[state=closed]:animate-out data-[state=open]:animate-in',
            sideClass,
            props.class,
          )
        "
      >
        <div v-if="side === 'bottom'" class="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200" aria-hidden="true" />
        <VisuallyHidden v-if="hideTitle">
          <DialogTitle>{{ title }}</DialogTitle>
          <DialogDescription v-if="description">{{ description }}</DialogDescription>
        </VisuallyHidden>
        <slot v-else-if="$slots.header" name="header" />
        <header v-else class="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-3.5">
          <div class="min-w-0">
            <DialogTitle class="text-base font-semibold tracking-tight">{{ title }}</DialogTitle>
            <DialogDescription v-if="description" class="text-sm text-slate-500">{{ description }}</DialogDescription>
          </div>
          <DialogClose
            class="focus-ring -mr-2 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-ink"
            aria-label="Close"
          >
            <X class="size-5" aria-hidden="true" />
          </DialogClose>
        </header>
        <div class="min-h-0 flex-1 overflow-y-auto">
          <slot />
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
