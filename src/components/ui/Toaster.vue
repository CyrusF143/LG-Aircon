<script setup>
import { ToastClose, ToastDescription, ToastProvider, ToastRoot, ToastTitle, ToastViewport } from 'reka-ui'
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'
import { useToasts } from 'src/composables/useToast'

// Mounted once in App.vue. Show toasts with `toast()` from composables/useToast.
const { toasts, dismiss } = useToasts()

const TONES = {
  info: { icon: Info, class: 'text-sky-500' },
  success: { icon: CircleCheck, class: 'text-emerald-500' },
  warning: { icon: TriangleAlert, class: 'text-amber-500' },
  error: { icon: CircleAlert, class: 'text-red-500' },
}
const toneOf = (t) => TONES[t] || TONES.info
</script>

<template>
  <ToastProvider swipe-direction="right">
    <ToastRoot
      v-for="t in toasts"
      :key="t.id"
      :duration="t.duration"
      :type="t.tone === 'error' ? 'foreground' : 'background'"
      class="group pointer-events-auto flex w-full items-start gap-3 rounded-2xl border border-border bg-surface-raised p-4 text-ink shadow-xl shadow-shade/15 data-[state=open]:animate-in data-[state=open]:slide-in-from-right-full data-[state=closed]:animate-out data-[state=closed]:fade-out data-[swipe=end]:animate-out data-[swipe=move]:translate-x-(--reka-toast-swipe-move-x)"
      @update:open="(open) => !open && dismiss(t.id)"
    >
      <component :is="toneOf(t.tone).icon" :class="cn('mt-0.5 size-5 shrink-0', toneOf(t.tone).class)" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <ToastTitle class="text-sm font-semibold">{{ t.title }}</ToastTitle>
        <ToastDescription v-if="t.description" class="mt-0.5 text-sm text-slate-500">{{ t.description }}</ToastDescription>
      </div>
      <ToastClose
        class="focus-ring -m-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-ink"
        aria-label="Dismiss"
      >
        <X class="size-4" aria-hidden="true" />
      </ToastClose>
    </ToastRoot>
    <ToastViewport
      class="fixed bottom-0 right-0 z-[100] flex w-full max-w-sm flex-col gap-2 p-4 outline-none max-md:bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"
    />
  </ToastProvider>
</template>
