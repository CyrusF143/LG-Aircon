<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { DialogClose } from 'reka-ui'
import { LogOut, Settings, X } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'
import { SECTIONS } from 'src/lib/sections'
import { useAccount } from 'src/composables/useAccount'
import { useLgStatus } from 'src/composables/useLgStatus'
import Logo from 'src/components/ui/Logo.vue'
import Sheet from 'src/components/ui/Sheet.vue'
import ThemeToggle from 'src/components/ui/ThemeToggle.vue'
import IconButton from 'src/components/ui/IconButton.vue'
import UserAvatar from './UserAvatar.vue'

/**
 * Left slide-in navigation for md and up (phones use BottomTabBar).
 * Focus trap, Escape and backdrop close come from Sheet (reka Dialog).
 */
const open = defineModel('open', { type: Boolean, default: false })

const route = useRoute()
const { name, email, signOut } = useAccount()
const { needsAttention } = useLgStatus()
const current = computed(() => route.meta.section)

const close = () => (open.value = false)
const item =
  'focus-ring flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition'
</script>

<template>
  <Sheet v-model:open="open" side="left" title="Navigation" hide-title>
    <div class="flex h-full flex-col">
      <div class="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5">
        <Logo />
        <DialogClose
          class="focus-ring -mr-2 flex size-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-ink"
          aria-label="Close navigation"
        >
          <X class="size-5" aria-hidden="true" />
        </DialogClose>
      </div>

      <nav aria-label="Sections" class="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        <p class="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Menu</p>
        <RouterLink
          v-for="s in SECTIONS"
          :key="s.key"
          :to="s.to"
          :aria-current="current === s.key ? 'page' : undefined"
          :class="cn(item, current === s.key ? 'bg-sky-50 text-ink ring-1 ring-sky-100' : 'text-slate-600 hover:bg-slate-50')"
          @click="close"
        >
          <span
            :class="
              cn(
                'flex size-9 shrink-0 items-center justify-center rounded-xl',
                current === s.key
                  ? 'bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'bg-slate-100 text-slate-500',
              )
            "
          >
            <component :is="s.icon" class="size-[18px]" aria-hidden="true" />
          </span>
          <span class="flex min-w-0 flex-1 flex-col leading-tight">
            {{ s.label }}
            <span class="truncate text-xs font-normal text-slate-400">{{ s.hint }}</span>
          </span>
          <span v-if="s.key === 'device' && needsAttention" class="size-2 rounded-full bg-amber-500" aria-label="Needs attention" />
        </RouterLink>
      </nav>

      <div class="space-y-1 border-t border-slate-100 p-3">
        <RouterLink
          to="/settings"
          :aria-current="current === 'settings' ? 'page' : undefined"
          :class="cn(item, current === 'settings' ? 'bg-sky-50 text-ink' : 'text-slate-600 hover:bg-slate-50')"
          @click="close"
        >
          <span class="flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <Settings class="size-[18px]" aria-hidden="true" />
          </span>
          Settings
        </RouterLink>
        <div class="flex items-center justify-between gap-3 px-3 py-2">
          <span class="text-sm font-medium text-slate-600">Theme</span>
          <ThemeToggle />
        </div>
        <div class="flex items-center gap-3 rounded-2xl px-3 py-2.5">
          <UserAvatar class="size-9" />
          <span class="min-w-0 flex-1 leading-tight">
            <span class="block truncate text-sm font-medium text-ink">{{ name }}</span>
            <span class="block truncate text-xs text-slate-400">{{ email }}</span>
          </span>
          <IconButton label="Sign out" size="icon-sm" @click="signOut"><LogOut /></IconButton>
        </div>
      </div>
    </div>
  </Sheet>
</template>
