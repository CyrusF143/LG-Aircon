<script setup>
import { MessagesSquare, Trash2 } from 'lucide-vue-next'
import { chatTitle } from 'src/lib/insights'
import { fmtDateTime } from 'src/lib/format'
import { cn } from 'src/lib/utils'
import { ErrorState, IconButton, Skeleton } from 'src/components/ui'

/** Saved chats, newest first. Emits `open` (continue) and `delete`. */
defineProps({
  sessions: { type: Array, default: () => [] },
  loaded: Boolean,
  error: { type: Object, default: null },
  activeId: { type: String, default: null },
})
defineEmits(['open', 'delete', 'retry'])
</script>

<template>
  <ErrorState v-if="error && !loaded" inline title="Couldn't load your chats" :message="error.message" @retry="$emit('retry')" />
  <div v-else-if="!loaded" class="space-y-2" aria-busy="true">
    <Skeleton v-for="i in 3" :key="i" class="h-14 rounded-xl" />
  </div>
  <div v-else-if="!sessions.length" class="flex flex-col items-center px-4 py-6 text-center">
    <MessagesSquare class="size-6 text-slate-400" aria-hidden="true" />
    <p class="mt-2 text-sm text-slate-500">Saved chats appear here. A chat is saved when you start a new one or leave the page.</p>
  </div>
  <ul v-else class="space-y-1">
    <li v-for="s in sessions" :key="s.id" class="group relative">
      <button
        type="button"
        :class="
          cn(
            'focus-ring w-full cursor-pointer rounded-xl py-2.5 pl-3 pr-11 text-left transition hover:bg-slate-100',
            s.id === activeId && 'bg-blue-50 ring-1 ring-inset ring-blue-100 hover:bg-blue-50',
          )
        "
        :aria-current="s.id === activeId ? 'true' : undefined"
        @click="$emit('open', s)"
      >
        <span class="line-clamp-2 text-sm font-medium text-ink">{{ chatTitle(s) }}</span>
        <span class="mt-0.5 block truncate text-xs text-slate-500">
          {{ fmtDateTime(s.savedAt) }}<template v-if="s.period"> · {{ s.period }}</template>
        </span>
      </button>
      <IconButton
        :label="`Delete chat: ${chatTitle(s)}`"
        size="icon-sm"
        class="absolute right-1.5 top-2 hover:text-red-600"
        @click="$emit('delete', s)"
      >
        <Trash2 />
      </IconButton>
    </li>
  </ul>
</template>
