<script setup>
import { useId } from 'vue'
import { cn } from 'src/lib/utils'

/**
 * Labelled text input. Slots: `leading` (icon inside the field, left),
 * `trailing` (e.g. a show-password button).
 */
const model = defineModel({ type: [String, Number], default: '' })
const props = defineProps({
  label: { type: String, default: '' },
  hint: { type: String, default: '' },
  error: { type: String, default: '' },
  type: { type: String, default: 'text' },
  placeholder: { type: String, default: '' },
  required: Boolean,
  disabled: Boolean,
  class: { type: [String, Array, Object], default: '' },
})
defineOptions({ inheritAttrs: false })

const id = useId()
</script>

<template>
  <div :class="cn('flex flex-col gap-1.5', props.class)">
    <label v-if="label" :for="id" class="text-sm font-medium text-slate-700">
      {{ label }}<span v-if="required" class="text-red-500" aria-hidden="true"> *</span>
    </label>
    <div class="relative">
      <span
        v-if="$slots.leading"
        class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400 [&_svg]:size-4"
      >
        <slot name="leading" />
      </span>
      <input
        :id="id"
        v-model="model"
        v-bind="$attrs"
        :type="type"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        :aria-invalid="!!error || undefined"
        :aria-describedby="error || hint ? `${id}-msg` : undefined"
        :class="
          cn(
            'h-10 w-full rounded-xl border border-input bg-surface px-3 text-sm text-ink shadow-xs transition placeholder:text-slate-400',
            'focus:border-sky-400 focus:outline-none focus:ring-3 focus:ring-sky-400/25',
            'disabled:cursor-not-allowed disabled:opacity-60',
            $slots.leading && 'pl-9',
            $slots.trailing && 'pr-10',
            error && 'border-red-400 focus:border-red-400 focus:ring-red-400/25',
          )
        "
      />
      <span v-if="$slots.trailing" class="absolute inset-y-0 right-1 flex items-center">
        <slot name="trailing" />
      </span>
    </div>
    <p v-if="error || hint" :id="`${id}-msg`" :class="cn('text-xs', error ? 'text-red-600' : 'text-slate-500')">
      {{ error || hint }}
    </p>
  </div>
</template>
