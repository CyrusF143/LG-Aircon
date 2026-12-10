<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Ellipsis } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'
import { MORE_SECTIONS, TAB_SECTIONS } from 'src/lib/sections'
import { useLgStatus } from 'src/composables/useLgStatus'
import MoreSheet from './MoreSheet.vue'

/**
 * Phone navigation (below md): 4 section tabs + More. See plan §5.4.
 * Hides while the on-screen keyboard is open so it never covers an input.
 */
const route = useRoute()
const { needsAttention } = useLgStatus()
const moreOpen = ref(false)

const current = computed(() => route.meta.section)
const moreActive = computed(
  () => current.value === 'settings' || MORE_SECTIONS.some((s) => s.key === current.value),
)

// On-screen keyboard: the visual viewport shrinks well below the layout viewport.
const keyboardOpen = ref(false)
const onViewport = () => {
  const vv = window.visualViewport
  keyboardOpen.value = !!vv && window.innerHeight - vv.height > 150
}
onMounted(() => window.visualViewport?.addEventListener('resize', onViewport))
onBeforeUnmount(() => window.visualViewport?.removeEventListener('resize', onViewport))

const tab =
  'focus-ring flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] transition'
const pill = 'relative flex h-7 w-12 items-center justify-center rounded-full transition [&_svg]:size-5'
</script>

<template>
  <nav
    v-show="!keyboardOpen"
    aria-label="Sections"
    class="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-surface/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
  >
    <div class="mx-auto flex max-w-lg items-stretch gap-1 px-2 py-1">
      <RouterLink
        v-for="s in TAB_SECTIONS"
        :key="s.key"
        :to="s.to"
        :aria-current="current === s.key ? 'page' : undefined"
        :class="cn(tab, current === s.key ? 'font-semibold text-ink' : 'font-medium text-slate-500')"
      >
        <span :class="cn(pill, current === s.key && 'bg-sky-50 text-blue-600 ring-1 ring-sky-100')">
          <component :is="s.icon" aria-hidden="true" :stroke-width="current === s.key ? 2.4 : 2" />
        </span>
        {{ s.short }}
      </RouterLink>

      <button
        type="button"
        :aria-expanded="moreOpen"
        :aria-current="moreActive ? 'page' : undefined"
        :class="cn(tab, moreActive ? 'font-semibold text-ink' : 'font-medium text-slate-500')"
        @click="moreOpen = true"
      >
        <span :class="cn(pill, moreActive && 'bg-sky-50 text-blue-600 ring-1 ring-sky-100')">
          <Ellipsis aria-hidden="true" />
          <span
            v-if="needsAttention"
            class="absolute right-2 top-0.5 size-2 rounded-full bg-amber-500 ring-2 ring-surface"
            aria-hidden="true"
          />
        </span>
        More<span v-if="needsAttention" class="sr-only"> (needs attention)</span>
      </button>
    </div>
  </nav>
  <MoreSheet v-model:open="moreOpen" />
</template>
