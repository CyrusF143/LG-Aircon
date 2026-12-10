<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useTimestamp } from '@vueuse/core'
import { ArrowLeftRight, Menu, RefreshCw } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'
import { fmtAgo } from 'src/lib/format'
import { useDeviceStore } from 'src/stores/deviceStore'
import { usePageRefreshState } from 'src/composables/usePageRefresh'
import Logo from 'src/components/ui/Logo.vue'
import IconButton from 'src/components/ui/IconButton.vue'
import Tooltip from 'src/components/ui/Tooltip.vue'
import UserMenu from './UserMenu.vue'

/**
 * Sticky glass header. md+: menu button, logo + device subtitle, Change device,
 * Refresh, account menu. Phones: logo tile + page title, Refresh (the rest
 * lives in the More sheet).
 */
defineProps({
  maxWidth: { type: String, required: true },
  /** false: no menu button / Change device; account menu on every screen size. */
  nav: { type: Boolean, default: true },
})
const emit = defineEmits(['open-nav'])

const route = useRoute()
const deviceStore = useDeviceStore()
const { available, refreshing, lastUpdated, refresh } = usePageRefreshState()
const now = useTimestamp({ interval: 30_000 })

const device = computed(() => deviceStore.selectedDevice)
const subtitle = computed(() =>
  device.value ? [device.value.name, device.value.model || device.value.type].filter(Boolean).join(' · ') : '',
)
const refreshLabel = computed(() =>
  lastUpdated.value ? `Refresh · updated ${fmtAgo(lastUpdated.value, now.value)}` : 'Refresh',
)

const headerButton =
  'focus-ring inline-flex h-9 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium text-slate-600 transition hover:bg-surface hover:text-ink hover:shadow-sm [&_svg]:size-4'
</script>

<template>
  <header class="sticky top-0 z-20 border-b border-surface/60 bg-header/75 backdrop-blur-xl">
    <div :class="cn('mx-auto flex h-(--shell-header-h) w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8', maxWidth)">
      <div class="flex min-w-0 items-center gap-2">
        <IconButton v-if="nav" label="Open navigation" :tooltip="false" class="-ml-2 max-md:hidden" @click="emit('open-nav')"><Menu /></IconButton>

        <RouterLink to="/" class="focus-ring flex min-w-0 items-center gap-2.5 rounded-xl" aria-label="AirCon Monitor, dashboard">
          <!-- Phones: tile only; the page title sits beside it. -->
          <Logo :show-text="false" class="md:hidden" />
          <Logo class="max-md:hidden" />
        </RouterLink>

        <div class="min-w-0 leading-tight md:hidden">
          <!-- Not a heading: each page has its own <h1>. -->
          <p class="truncate text-base font-semibold tracking-tight text-ink">{{ route.meta.title }}</p>
          <p v-if="subtitle" class="truncate text-[11px] text-slate-500">{{ subtitle }}</p>
        </div>
        <p v-if="subtitle" class="ml-1 max-w-xs truncate border-l border-slate-200 pl-3 text-xs text-slate-500 max-md:hidden">
          {{ subtitle }}
        </p>
      </div>

      <nav class="flex shrink-0 items-center gap-1" aria-label="Page actions">
        <Tooltip v-if="nav" content="Change device">
          <RouterLink to="/devices" :class="cn(headerButton, 'max-md:hidden')">
            <ArrowLeftRight aria-hidden="true" /><span class="max-lg:sr-only">Change device</span>
          </RouterLink>
        </Tooltip>
        <IconButton v-if="available" :label="refreshLabel" :loading="refreshing" @click="refresh"><RefreshCw /></IconButton>
        <div :class="['ml-1', nav && 'max-md:hidden']"><UserMenu /></div>
      </nav>
    </div>
  </header>
</template>
