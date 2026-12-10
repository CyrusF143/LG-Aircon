<script setup>
import { useId } from 'vue'
import {
  SelectContent,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from 'reka-ui'
import { Check, ChevronDown } from 'lucide-vue-next'
import { cn } from 'src/lib/utils'

/** Dropdown. options: [{ value, label, description? }] */
const model = defineModel({ type: [String, Number], default: undefined })
const props = defineProps({
  options: { type: Array, required: true },
  label: { type: String, default: '' },
  placeholder: { type: String, default: 'Select…' },
  disabled: Boolean,
  class: { type: [String, Array, Object], default: '' },
})

const id = useId()
</script>

<template>
  <div :class="cn('flex flex-col gap-1.5', props.class)">
    <label v-if="label" :for="id" class="text-sm font-medium text-slate-700">{{ label }}</label>
    <SelectRoot v-model="model" :disabled="disabled">
      <SelectTrigger
        :id="id"
        class="focus-ring flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-input bg-surface px-3 text-left text-sm text-ink shadow-xs transition data-[placeholder]:text-slate-400 disabled:opacity-60"
      >
        <SelectValue :placeholder="placeholder" />
        <SelectIcon><ChevronDown class="size-4 text-slate-400" aria-hidden="true" /></SelectIcon>
      </SelectTrigger>
      <SelectPortal>
        <SelectContent
          position="popper"
          :side-offset="6"
          class="z-50 max-h-72 min-w-(--reka-select-trigger-width) overflow-hidden rounded-xl border border-border bg-surface-raised p-1 text-ink shadow-xl shadow-shade/15 data-[state=open]:animate-in data-[state=open]:fade-in"
        >
          <SelectViewport>
            <SelectItem
              v-for="o in options"
              :key="o.value"
              :value="o.value"
              class="relative flex cursor-pointer select-none flex-col rounded-lg py-2 pl-8 pr-3 text-sm outline-none data-[highlighted]:bg-slate-100 data-[disabled]:opacity-50"
            >
              <SelectItemIndicator class="absolute left-2 top-2.5">
                <Check class="size-4 text-blue-600" aria-hidden="true" />
              </SelectItemIndicator>
              <SelectItemText>{{ o.label }}</SelectItemText>
              <span v-if="o.description" class="text-xs text-slate-500">{{ o.description }}</span>
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectPortal>
    </SelectRoot>
  </div>
</template>
