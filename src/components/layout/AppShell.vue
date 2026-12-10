<script setup>
import { ref } from 'vue'
import { cn } from 'src/lib/utils'
import AppHeader from './AppHeader.vue'
import NavDrawer from './NavDrawer.vue'
import BottomTabBar from './BottomTabBar.vue'

/**
 * Page chrome for every signed-in page: sky backdrop, sticky header, drawer
 * (md+) and bottom tab bar (phones). See plan §5.
 *
 * `fill`: the page fills the viewport below the header instead of growing
 * with its content (AI Insights' chat); `main` scrolls only if the viewport
 * is too short.
 * `nav`: section navigation (drawer + tab bar). Off on the device picker.
 */
defineProps({
  fill: Boolean,
  nav: { type: Boolean, default: true },
  // 1280 px, up to 1680 px on large monitors so pages don't leave wide margins.
  maxWidth: { type: String, default: 'max-w-7xl 2xl:max-w-[1680px]' },
})

const navOpen = ref(false)
</script>

<template>
  <!-- --shell-header-h / --shell-tabbar-h: chrome sizes for pages that
       position things against them. -->
  <div
    :class="
      cn(
        'relative flex flex-col bg-page [--shell-header-h:3.5rem] md:[--shell-header-h:4rem]',
        fill ? 'h-dvh' : 'min-h-dvh',
        nav ? '[--shell-tabbar-h:calc(4.5rem+env(safe-area-inset-bottom))] md:[--shell-tabbar-h:0px]' : '[--shell-tabbar-h:0px]',
      )
    "
  >
    <div aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-0 h-[480px] overflow-hidden">
      <div class="absolute inset-0 bg-gradient-to-b from-page-top via-page-mid to-page" />
      <div class="absolute -right-24 -top-32 size-96 rounded-full bg-sky-200/50 blur-3xl dark:bg-sky-200/20" />
      <div class="absolute -left-24 top-10 size-80 rounded-full bg-surface/70 blur-3xl" />
    </div>

    <AppHeader :max-width="maxWidth" :nav="nav" @open-nav="navOpen = true" />

    <!-- `isolate` keeps page z-indexes inside main, below the app header,
         drawer and sheets. -->
    <main
      :class="
        cn(
          'relative isolate mx-auto flex w-full flex-1 flex-col px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8',
          maxWidth,
          // Bottom padding always includes room for the phone tab bar.
          fill
            ? 'min-h-0 overflow-y-auto pb-[calc(1rem+var(--shell-tabbar-h))] sm:pb-[calc(1.5rem+var(--shell-tabbar-h))]'
            : 'pb-[calc(2.5rem+var(--shell-tabbar-h))]',
        )
      "
    >
      <slot />
    </main>

    <template v-if="nav">
      <NavDrawer v-model:open="navOpen" />
      <BottomTabBar />
    </template>
  </div>
</template>
