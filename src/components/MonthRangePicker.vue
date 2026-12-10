<template>
  <div class="month-range-picker">
    <div class="month-range-picker-header">
      <q-btn @click="changeYear(false)" dense flat round icon="navigate_before" />
      <span class="text-subtitle2 text-weight-medium">{{ viewYear }}</span>
      <q-btn @click="changeYear(true)" dense flat round icon="navigate_next" />
    </div>

    <div class="month-range-picker-hint text-caption q-mb-xs text-center">
      {{ selecting === 'from' ? 'Select start month' : 'Select end month' }}
    </div>

    <div class="month-range-picker-months">
      <button
        v-for="month in displayedMonths"
        :key="month.getTime()"
        class="month-btn"
        :class="{
          'month-current': isCurrentMonth(month),
          'month-start': isStart(month),
          'month-end': isEnd(month),
          'month-in-range': isInRange(month),
        }"
        @click="selectMonth(month)"
      >
        {{ month.toLocaleDateString([], { month: 'short' }) }}
      </button>
    </div>

    <div v-if="from || to" class="text-caption text-muted q-mt-sm text-center">
      {{ from ? fmtDisplay(from) : '?' }} – {{ to ? fmtDisplay(to) : '?' }}
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';

const props = defineProps({
  modelValue: { default: null }
});
const emit = defineEmits(['update:modelValue']);

const viewYear = ref(new Date().getFullYear());
const selecting = ref('from');
const from = ref(null);
const to = ref(null);

const clean = (d) => {
  const c = new Date(d);
  c.setDate(1); c.setHours(0, 0, 0, 0);
  return c;
};

const fmtDisplay = (d) =>
  `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;

const displayedMonths = computed(() => {
  const months = [];
  for (let i = 0; i < 12; i++) months.push(new Date(viewYear.value, i, 1));
  return months;
});

const isCurrentMonth = (m) => {
  const now = clean(new Date());
  return m.getTime() === now.getTime();
};
const isStart = (m) => from.value && m.getTime() === from.value.getTime();
const isEnd = (m) => to.value && m.getTime() === to.value.getTime();
const isInRange = (m) =>
  from.value && to.value &&
  m.getTime() > from.value.getTime() &&
  m.getTime() < to.value.getTime();

const changeYear = (up) => { viewYear.value += up ? 1 : -1; };

const selectMonth = (month) => {
  const m = clean(month);
  if (selecting.value === 'from') {
    from.value = m;
    to.value = null;
    selecting.value = 'to';
  } else {
    if (m < from.value) {
      // clicked before from — restart
      from.value = m;
      to.value = null;
    } else {
      to.value = m;
      selecting.value = 'from';
      emit('update:modelValue', { from: from.value, to: to.value });
    }
  }
};

watch(() => props.modelValue, (val) => {
  if (val?.from && val?.to) {
    from.value = clean(val.from);
    to.value = clean(val.to);
    viewYear.value = from.value.getFullYear();
    selecting.value = 'from';
  }
}, { immediate: true });
</script>

<style scoped>
.month-range-picker {
  width: 272px;
  padding: 8px 6px 4px;
  user-select: none;
  color: var(--app-ink);
}
.month-range-picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}
.month-range-picker-hint {
  color: var(--app-muted) !important;
}
.month-range-picker-months {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
}
.month-btn {
  padding: 9px 0;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--app-ink);
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  transition: background 0.15s, color 0.15s;
}
.month-btn:hover {
  background: var(--app-surface-3);
}
.month-current {
  font-weight: 700;
  color: var(--app-primary-ink);
}
.month-start,
.month-end {
  background: var(--app-primary-solid) !important;
  color: #fff !important;
  font-weight: 700;
}
.month-in-range {
  background: var(--tone-energy-bg);
  color: var(--app-primary-ink);
}
</style>
