<script setup>
import { RouterLink } from 'vue-router'
import { ArrowLeft, Compass } from 'lucide-vue-next'
import { Button, Logo } from 'src/components/ui'

/** Unknown URL. Public, outside the shell. */
</script>

<template>
  <div class="relative flex min-h-dvh flex-col bg-page">
    <div aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-0 h-[480px] overflow-hidden">
      <div class="absolute inset-0 bg-gradient-to-b from-page-top via-page-mid to-page" />
      <div class="absolute -right-24 -top-32 size-96 rounded-full bg-sky-200/50 blur-3xl dark:bg-sky-200/20" />
    </div>

    <header class="relative px-4 py-4 sm:px-8">
      <RouterLink to="/" class="focus-ring inline-flex rounded-xl"><Logo /></RouterLink>
    </header>

    <main class="relative flex flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
      <div class="flex size-16 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 ring-1 ring-sky-100">
        <Compass class="size-8" aria-hidden="true" />
      </div>
      <p class="mt-6 text-sm font-semibold text-blue-600">404</p>
      <h1 class="mt-1 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Page not found</h1>
      <p class="mt-3 max-w-sm text-sm text-slate-500">The link may be old or mistyped. Your dashboard is one click away.</p>
      <Button :as="RouterLink" to="/" size="lg" class="mt-8"><ArrowLeft />Back to dashboard</Button>
    </main>
  </div>
</template>
