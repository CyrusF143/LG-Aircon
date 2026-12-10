<script setup>
import { AvatarFallback, AvatarImage, AvatarRoot } from 'reka-ui'
import { cn } from 'src/lib/utils'
import { useAccount } from 'src/composables/useAccount'

/** Signed-in user's photo, or their initials. */
const props = defineProps({ class: { type: [String, Array, Object], default: 'size-8' } })
const { photoURL, initials } = useAccount()
</script>

<template>
  <AvatarRoot
    :class="
      cn(
        'inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-100 to-blue-100 text-xs font-semibold text-blue-700 ring-2 ring-surface',
        props.class,
      )
    "
  >
    <AvatarImage v-if="photoURL" :src="photoURL" alt="" referrerpolicy="no-referrer" class="size-full object-cover" />
    <AvatarFallback :delay-ms="photoURL ? 400 : 0">{{ initials }}</AvatarFallback>
  </AvatarRoot>
</template>
