<script setup>
import { ToggleGroupItem, ToggleGroupRoot } from 'reka-ui'
import { cn } from 'src/lib/utils'

/**
 * Pick one of a few options (replaces q-btn-toggle).
 * options: [{ value, label, icon? }]. With `iconOnly`, labels become aria-labels.
 */
const model = defineModel({ type: [String, Number], required: true })
const props = defineProps({
  options: { type: Array, required: true },
  label: { type: String, required: true },
  iconOnly: Boolean,
  size: { type: String, default: 'md' },
  class: { type: [String, Array, Object], default: '' },
})

// Clicking the selected option would clear the value; keep one selected.
const update = (v) => {
  if (v !== undefined && v !== null && v !== '') model.value = v
}
</script>

<template>
  <ToggleGroupRoot
    type="single"
    :model-value="model"
    :aria-label="label"
    :class="cn('inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-1', props.class)"
    @update:model-value="update"
  >
    <ToggleGroupItem
      v-for="o in options"
      :key="o.value"
      :value="o.value"
      :aria-label="iconOnly ? o.label : undefined"
      :title="iconOnly ? o.label : undefined"
      :class="
        cn(
          'focus-ring inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg font-medium text-slate-500 transition hover:text-ink [&_svg]:size-4',
          size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-sm',
          iconOnly && (size === 'sm' ? 'w-7 px-0' : 'w-8 px-0'),
          'data-[state=on]:bg-surface data-[state=on]:text-ink data-[state=on]:shadow-sm dark:data-[state=on]:bg-slate-200',
        )
      "
    >
      <component :is="o.icon" v-if="o.icon" aria-hidden="true" />
      <span v-if="!iconOnly">{{ o.label }}</span>
    </ToggleGroupItem>
  </ToggleGroupRoot>
</template>
