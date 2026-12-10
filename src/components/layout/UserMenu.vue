<script setup>
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'reka-ui'
import { useRouter } from 'vue-router'
import { AirVent, LogOut, Settings } from 'lucide-vue-next'
import { useAccount } from 'src/composables/useAccount'
import { useLgStatus } from 'src/composables/useLgStatus'
import UserAvatar from './UserAvatar.vue'

// Header account menu (md and up). Phones use the More sheet instead.
const router = useRouter()
const { name, email, signOut } = useAccount()
const { needsAttention } = useLgStatus()

const item =
  'flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-slate-700 outline-none data-[highlighted]:bg-slate-100 data-[highlighted]:text-ink [&_svg]:size-4 [&_svg]:text-slate-400'
</script>

<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger
      class="focus-ring relative flex cursor-pointer items-center rounded-full p-0.5 transition hover:ring-2 hover:ring-sky-200"
      aria-label="Account menu"
    >
      <UserAvatar />
      <span
        v-if="needsAttention"
        class="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-amber-500 ring-2 ring-header"
        aria-hidden="true"
      />
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        align="end"
        :side-offset="8"
        class="z-50 w-64 rounded-2xl border border-border bg-surface-raised p-1.5 text-ink shadow-xl shadow-shade/15 data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-95"
      >
        <DropdownMenuLabel class="flex items-center gap-3 px-2.5 py-2">
          <UserAvatar class="size-9" />
          <span class="min-w-0">
            <span class="block truncate text-sm font-semibold">{{ name }}</span>
            <span class="block truncate text-xs text-slate-500">{{ email }}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator class="my-1 h-px bg-slate-100" />
        <DropdownMenuItem :class="item" @select="router.push('/device')">
          <AirVent />Device & LG account
          <span v-if="needsAttention" class="ml-auto size-2 rounded-full bg-amber-500" aria-label="Needs attention" />
        </DropdownMenuItem>
        <DropdownMenuItem :class="item" @select="router.push('/settings')"><Settings />Settings</DropdownMenuItem>
        <DropdownMenuSeparator class="my-1 h-px bg-slate-100" />
        <DropdownMenuItem :class="[item, 'text-red-600 data-[highlighted]:bg-red-50 data-[highlighted]:text-red-700 [&_svg]:text-red-500']" @select="signOut">
          <LogOut />Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
