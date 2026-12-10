<template>
  <q-btn-toggle
    :model-value="modelValue"
    :options="options"
    no-caps
    unelevated
    dense
    :aria-label="label"
    class="segmented"
    @update:model-value="$emit('update:modelValue', $event)"
  />
</template>

<script setup>
// Segmented control (styled q-btn-toggle, see quasar-overrides.scss).
defineProps({
  modelValue: { type: [String, Number, Boolean], default: null },
  /** [{ label, value, icon? }] */
  options: { type: Array, required: true },
  label: { type: String, default: '' },
})
defineEmits(['update:modelValue'])
</script>
