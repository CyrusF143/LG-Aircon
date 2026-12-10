<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useTimestamp } from '@vueuse/core'
import { Fan, KeyRound, Lightbulb, Snowflake, Thermometer, Wind } from 'lucide-vue-next'
import { fmtAgo, fmtNumber, fmtTemp } from 'src/lib/format'
import { cn } from 'src/lib/utils'
import { Button, ErrorState, Skeleton, StatusPill } from 'src/components/ui'

/** The selected aircon right now: power, temperatures, mode, fan. */
const props = defineProps({
  device: { type: Object, required: true },
  /** describeState() result, or null while loading / on error. */
  state: { type: Object, default: null },
  pill: { type: Object, default: null },
  loading: Boolean,
  error: { type: Object, default: null },
  updatedAt: { type: Number, default: null },
})
defineEmits(['retry'])

const now = useTimestamp({ interval: 30_000 })
const on = computed(() => props.state?.power === true)
const chips = computed(() => {
  const s = props.state
  if (!s) return []
  return [
    s.mode && { icon: Snowflake, label: 'Mode', value: s.mode },
    s.fan && { icon: Fan, label: 'Fan', value: s.fanStep ? `${s.fan} · ${s.fanStep}` : s.fan },
    s.runState && { icon: Wind, label: 'State', value: s.runState },
    s.display != null && { icon: Lightbulb, label: 'Display', value: s.display ? 'On' : 'Off' },
  ].filter(Boolean)
})
</script>

<template>
  <section class="panel relative overflow-hidden p-5 sm:p-6" aria-labelledby="hero-title">
    <!-- Cool glow while running -->
    <div
      aria-hidden="true"
      :class="
        cn(
          'pointer-events-none absolute -right-16 -top-20 size-72 rounded-full blur-3xl transition-opacity duration-700',
          'bg-sky-300/40 dark:bg-sky-300/15',
          on ? 'opacity-100' : 'opacity-0',
        )
      "
    />

    <div class="relative flex items-start gap-4">
      <span
        :class="
          cn(
            'flex size-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-md transition-colors',
            on ? 'bg-gradient-to-br from-sky-400 to-blue-600 shadow-blue-600/25' : 'bg-slate-300 shadow-transparent dark:bg-slate-200',
          )
        "
      >
        <Snowflake :class="cn('size-7', on && 'motion-safe:animate-[spin_12s_linear_infinite]')" aria-hidden="true" />
      </span>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 id="hero-title" class="truncate text-xl font-semibold tracking-tight text-ink sm:text-2xl">{{ device.name }}</h1>
          <StatusPill v-if="pill" :status="pill.status" :label="pill.label" />
          <Skeleton v-else-if="loading" class="h-6 w-20 rounded-full" />
        </div>
        <p class="mt-0.5 truncate text-sm text-slate-500">
          {{ [device.model || device.type, updatedAt ? `Updated ${fmtAgo(updatedAt, now)}` : ''].filter(Boolean).join(' · ') }}
        </p>
      </div>
    </div>

    <!-- Error without any state yet -->
    <div v-if="error && !state" class="relative mt-5">
      <ErrorState
        inline
        :title="error.kind === 'auth' ? 'LG ThinQ rejected your token' : `Couldn't get the aircon's status`"
        :message="error.kind === 'auth' ? 'Add a new Personal Access Token to see live status.' : error.message"
        :retryable="error.kind !== 'auth'"
        :retrying="loading"
        @retry="$emit('retry')"
      />
      <Button v-if="error.kind === 'auth'" :as="RouterLink" to="/login?step=setup" size="sm" class="mt-3"><KeyRound />Update token</Button>
    </div>

    <!-- Loading -->
    <div v-else-if="!state" class="relative mt-6 flex flex-col gap-4" aria-busy="true" aria-label="Loading status">
      <Skeleton class="h-12 w-48" />
      <div class="flex gap-2"><Skeleton v-for="i in 3" :key="i" class="h-14 w-28 rounded-2xl" /></div>
    </div>

    <template v-else>
      <!-- Temperatures -->
      <div class="relative mt-6 flex flex-wrap items-end gap-x-8 gap-y-3">
        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Room now</p>
          <p class="mt-1 flex items-baseline gap-1 text-5xl font-semibold tracking-tight text-ink tabular-nums">
            {{ fmtNumber(state.current, Number.isInteger(state.current) ? 0 : 1) }}<span class="text-2xl font-medium text-slate-400">°{{ state.unit }}</span>
          </p>
        </div>
        <div class="pb-1">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Set to</p>
          <p class="mt-1 flex items-center gap-1.5 text-2xl font-semibold text-blue-600 tabular-nums">
            <Thermometer class="size-5" aria-hidden="true" />{{ fmtTemp(state.target, state.unit) }}
          </p>
        </div>
      </div>

      <!-- Mode, fan, ... -->
      <dl v-if="chips.length" class="relative mt-5 flex flex-wrap gap-2">
        <div v-for="c in chips" :key="c.label" class="flex items-center gap-2.5 rounded-2xl bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-100">
          <component :is="c.icon" class="size-4 text-slate-400" aria-hidden="true" />
          <div class="leading-tight">
            <dt class="text-[11px] text-slate-500">{{ c.label }}</dt>
            <dd class="text-sm font-medium text-ink">{{ c.value }}</dd>
          </div>
        </div>
      </dl>
    </template>
  </section>
</template>
