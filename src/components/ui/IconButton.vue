<script setup>
import Button from './Button.vue'
import Tooltip from './Tooltip.vue'

/** Icon-only button. `label` is required: it is the aria-label and the tooltip. */
defineProps({
  label: { type: String, required: true },
  variant: { type: String, default: 'ghost' },
  size: { type: String, default: 'icon' },
  loading: Boolean,
  disabled: Boolean,
  tooltip: { type: Boolean, default: true },
})
// class / @click / other attrs go to the <Button>, not through the renderless Tooltip.
defineOptions({ inheritAttrs: false })
</script>

<template>
  <Tooltip v-if="tooltip" :content="label">
    <Button v-bind="$attrs" :variant="variant" :size="size" :loading="loading" :disabled="disabled" :aria-label="label">
      <slot v-if="!loading" />
    </Button>
  </Tooltip>
  <Button v-else v-bind="$attrs" :variant="variant" :size="size" :loading="loading" :disabled="disabled" :aria-label="label">
    <slot v-if="!loading" />
  </Button>
</template>
