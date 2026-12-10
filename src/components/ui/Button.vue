<script>
import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  'focus-ring inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-brand-foreground shadow-sm shadow-blue-600/20 hover:bg-brand/90 active:bg-brand/85',
        secondary: 'bg-slate-100 text-slate-800 hover:bg-slate-200',
        outline: 'border border-slate-200 bg-surface text-slate-700 hover:bg-slate-50 hover:text-ink',
        ghost: 'text-slate-600 hover:bg-slate-100 hover:text-ink',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        link: 'h-auto px-0 text-brand underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 px-3 text-xs [&_svg]:size-3.5',
        md: 'h-10 px-4 [&_svg]:size-4',
        lg: 'h-12 px-5 text-base [&_svg]:size-5',
        icon: 'size-10 [&_svg]:size-[18px]',
        'icon-sm': 'size-8 rounded-lg [&_svg]:size-4',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)
</script>

<script setup>
import { Primitive } from 'reka-ui'
import { LoaderCircle } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'

const props = defineProps({
  variant: { type: String, default: 'primary' },
  size: { type: String, default: 'md' },
  /** Render as another element/component, e.g. as="a" or :as="RouterLink". */
  as: { type: [String, Object], default: 'button' },
  asChild: Boolean,
  type: { type: String, default: 'button' },
  loading: Boolean,
  disabled: Boolean,
  class: { type: [String, Array, Object], default: '' },
})
</script>

<template>
  <Primitive
    :as="as"
    :as-child="asChild"
    :type="as === 'button' ? type : undefined"
    :disabled="as === 'button' ? disabled || loading : undefined"
    :aria-busy="loading || undefined"
    :class="cn(buttonVariants({ variant: props.variant, size: props.size }), props.class)"
  >
    <LoaderCircle v-if="loading" class="animate-spin" aria-hidden="true" />
    <slot />
  </Primitive>
</template>
