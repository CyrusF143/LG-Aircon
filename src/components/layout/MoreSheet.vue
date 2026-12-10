<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeftRight, ChevronRight, LogOut, Settings } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'
import { MORE_SECTIONS } from 'src/lib/sections'
import { useAccount } from 'src/composables/useAccount'
import { useLgStatus } from 'src/composables/useLgStatus'
import Sheet from 'src/components/ui/Sheet.vue'
import ThemeToggle from 'src/components/ui/ThemeToggle.vue'
import UserAvatar from './UserAvatar.vue'

/** Phone "More" bottom sheet: secondary sections, theme and account. */
const open = defineModel('open', { type: Boolean, default: false })

const route = useRoute()
const { name, email, signOut } = useAccount()
const { needsAttention } = useLgStatus()
const current = computed(() => route.meta.section)

const items = computed(() => [
  ...MORE_SECTIONS.map((s) => ({ ...s, dot: s.key === 'device' && needsAttention.value })),
  { key: 'settings', to: '/settings', label: 'Settings', hint: 'Theme, AI, account', icon: Settings },
  { key: 'change-device', to: '/devices', label: 'Change device', hint: 'Pick another aircon', icon: ArrowLeftRight },
])

const close = () => (open.value = false)
const onSignOut = () => {
  close()
  signOut()
}
</script>

<template>
  <Sheet v-model:open="open" side="bottom" title="More">
    <div class="space-y-4 p-4">
      <nav aria-label="More" class="overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-100">
        <RouterLink
          v-for="(it, i) in items"
          :key="it.key"
          :to="it.to"
          :aria-current="current === it.key ? 'page' : undefined"
          :class="
            cn(
              'focus-ring flex min-h-14 items-center gap-3 px-4 py-2.5 transition active:bg-slate-100',
              i > 0 && 'border-t border-slate-100',
            )
          "
          @click="close"
        >
          <span
            :class="
              cn(
                'flex size-9 shrink-0 items-center justify-center rounded-xl',
                current === it.key ? 'bg-gradient-to-br from-sky-400 to-blue-600 text-white' : 'bg-surface text-slate-500 ring-1 ring-slate-200',
              )
            "
          >
            <component :is="it.icon" class="size-[18px]" aria-hidden="true" />
          </span>
          <span class="flex min-w-0 flex-1 flex-col leading-tight">
            <span class="text-sm font-medium text-ink">{{ it.label }}</span>
            <span class="truncate text-xs text-slate-500">{{ it.hint }}</span>
          </span>
          <span v-if="it.dot" class="size-2 rounded-full bg-amber-500" aria-label="Needs attention" />
          <ChevronRight class="size-4 text-slate-400" aria-hidden="true" />
        </RouterLink>
      </nav>

      <div class="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 ring-1 ring-slate-100">
        <span class="text-sm font-medium text-ink">Theme</span>
        <ThemeToggle :icon-only="false" />
      </div>

      <div class="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-100">
        <UserAvatar class="size-10" />
        <span class="min-w-0 flex-1 leading-tight">
          <span class="block truncate text-sm font-semibold text-ink">{{ name }}</span>
          <span class="block truncate text-xs text-slate-500">{{ email }}</span>
        </span>
        <button
          type="button"
          class="focus-ring inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-red-600 transition hover:bg-red-50"
          @click="onSignOut"
        >
          <LogOut class="size-4" aria-hidden="true" />Sign out
        </button>
      </div>
    </div>
  </Sheet>
</template>
