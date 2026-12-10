<script setup>
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui'
import { X } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'

/**
 * Modal dialog. Centered on sm+; on phones it becomes a bottom sheet.
 * Slots: default (body), footer (actions, right-aligned).
 * Focus trap, Escape and backdrop click come from reka-ui.
 */
const open = defineModel('open', { type: Boolean, default: false })
const props = defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  /** Tailwind max-width class for the panel on sm+. */
  width: { type: String, default: 'sm:max-w-md' },
  class: { type: [String, Array, Object], default: '' },
})
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay
        class="fixed inset-0 z-50 bg-tooltip/30 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=open]:animate-in data-[state=open]:fade-in"
      />
      <!-- No description: tell reka-ui so the content isn't described by a missing element (and it doesn't warn). -->
      <DialogContent
        v-bind="description ? {} : { 'aria-describedby': undefined }"
        :class="
          cn(
            'fixed z-50 flex max-h-[92dvh] w-full flex-col bg-surface text-ink shadow-2xl shadow-shade/25 outline-none',
            // phone: bottom sheet
            'inset-x-0 bottom-0 rounded-t-3xl pb-[env(safe-area-inset-bottom)] data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom',
            // sm+: centered card
            'sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:pb-0 sm:data-[state=open]:zoom-in-95 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=closed]:zoom-out-95 sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:fade-in sm:data-[state=closed]:fade-out',
            width,
            props.class,
          )
        "
      >
        <div class="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />
        <header class="flex items-start justify-between gap-4 px-5 pb-2 pt-4 sm:px-6 sm:pt-6">
          <div class="min-w-0">
            <DialogTitle class="text-lg font-semibold tracking-tight">{{ title }}</DialogTitle>
            <DialogDescription v-if="description" class="mt-1 text-sm text-slate-500">
              {{ description }}
            </DialogDescription>
          </div>
          <DialogClose
            class="focus-ring -mr-2 -mt-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-ink"
            aria-label="Close"
          >
            <X class="size-5" aria-hidden="true" />
          </DialogClose>
        </header>
        <div class="min-h-0 flex-1 overflow-y-auto px-5 py-3 sm:px-6">
          <slot />
        </div>
        <footer
          v-if="$slots.footer"
          class="flex flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end sm:px-6"
        >
          <slot name="footer" />
        </footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
