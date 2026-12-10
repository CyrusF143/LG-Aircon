<template>
  <AppPanel
    title="Gemini"
    caption="AI Insights runs on Google Gemini with your own key. Gemini's free tier is enough for daily use."
    icon="auto_awesome"
    tone="ai"
  >
    <EmptyState
      v-if="error && !loaded"
      compact
      icon="error"
      tone="negative"
      title="Couldn't load AI settings"
      :text="error.message"
    >
      <q-btn flat no-caps color="primary" icon="refresh" label="Try again" @click="reload" />
    </EmptyState>
    <div v-else-if="!loaded" class="column q-gutter-md" aria-busy="true">
      <q-skeleton v-for="i in 3" :key="i" type="QInput" />
    </div>

    <q-form v-else class="ai-form" @submit.prevent="submit">
      <div>
        <q-input v-model="apiKey" outlined label="API key" :type="showKey ? 'text' : 'password'" autocomplete="off" placeholder="AIza…">
          <template #prepend><q-icon name="key" /></template>
          <template #append>
            <q-btn
              flat
              round
              dense
              :icon="showKey ? 'visibility_off' : 'visibility'"
              :aria-label="showKey ? 'Hide key' : 'Show key'"
              @click="showKey = !showKey"
            />
          </template>
        </q-input>
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" class="ai-link">
          Get a free key in Google AI Studio<q-icon name="open_in_new" size="14px" />
        </a>
      </div>

      <div class="ai-model-row">
        <q-select
          v-model="model"
          outlined
          emit-value
          map-options
          label="Model"
          :options="modelOptions"
          class="ai-model"
        >
          <template #prepend><q-icon name="neurology" /></template>
          <template #option="scope">
            <q-item v-bind="scope.itemProps">
              <q-item-section>
                <q-item-label>{{ scope.opt.label }}</q-item-label>
                <q-item-label v-if="scope.opt.description" caption lines="2">{{ scope.opt.description }}</q-item-label>
              </q-item-section>
            </q-item>
          </template>
        </q-select>
        <q-btn
          outline
          round
          color="primary"
          icon="refresh"
          aria-label="Reload models for this key"
          :loading="modelsState === 'loading'"
          :disable="!apiKey.trim()"
          @click="loadModels"
        >
          <q-tooltip>Reload models for this key</q-tooltip>
        </q-btn>
      </div>

      <div>
        <q-input
          v-model="location"
          outlined
          label="Weather location"
          hint="City used for outdoor temperature in the AI's analysis."
        >
          <template #prepend><q-icon name="location_on" /></template>
        </q-input>
        <div class="ai-weather">
          <q-btn
            outline
            no-caps
            dense
            color="primary"
            icon="partly_cloudy_day"
            label="Check weather"
            class="ai-weather-btn"
            :loading="weatherState === 'loading'"
            :disable="!location.trim()"
            @click="checkWeather"
          />
          <span v-if="weather" class="ai-weather-text" aria-live="polite">
            {{ weather.location }}: {{ weather.temperature }}°C, {{ weather.humidity }}% humidity,
            {{ weather.description.toLowerCase() }}
          </span>
        </div>
      </div>

      <div class="ai-foot">
        <span v-if="dirty" class="text-faint">Unsaved changes</span>
        <q-btn type="submit" unelevated no-caps color="primary" icon="save" label="Save" :loading="saving" :disable="!dirty" />
      </div>
    </q-form>
  </AppPanel>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useAiSettings } from 'src/composables/useAiSettings'
import { DEFAULT_MODELS, listModels } from 'src/lib/gemini'
import { fetchWeather } from 'src/lib/weather'
import AppPanel from 'src/components/ui/AppPanel.vue'
import EmptyState from 'src/components/ui/EmptyState.vue'

/** Gemini API key, model and weather location for AI Insights. */
const $q = useQuasar()
const { settings, loaded, error, reload, save } = useAiSettings()

const apiKey = ref('')
const model = ref('')
const location = ref('')
const showKey = ref(false)
const saving = ref(false)

// Fill the form once settings arrive (and again if they reload).
watch(
  settings,
  (s) => {
    if (!s) return
    apiKey.value = s.apiKey
    model.value = s.model
    location.value = s.location
  },
  { immediate: true },
)
const dirty = computed(
  () =>
    !!settings.value &&
    (apiKey.value.trim() !== settings.value.apiKey ||
      model.value !== settings.value.model ||
      location.value.trim() !== settings.value.location),
)

// ---- Models ----
const models = ref(DEFAULT_MODELS)
const modelsState = ref('') // '' | loading | error
const modelOptions = computed(() => {
  const list = models.value.map((m) => ({ value: m.value, label: m.label, description: m.description }))
  // Keep a saved model selectable even if the list doesn't include it.
  if (model.value && !list.some((m) => m.value === model.value)) list.unshift({ value: model.value, label: model.value })
  return list
})
async function loadModels() {
  if (!apiKey.value.trim()) return
  modelsState.value = 'loading'
  try {
    const list = await listModels(apiKey.value.trim())
    if (list.length) models.value = list
    modelsState.value = ''
  } catch (err) {
    modelsState.value = 'error'
    $q.notify({
      type: 'negative',
      message: err.kind === 'auth' ? 'Gemini rejected this API key' : "Couldn't load models",
      caption: err.message,
    })
  }
}
watch(loaded, (l) => l && settings.value.apiKey && loadModels(), { immediate: true })

// ---- Weather check ----
const weather = ref(null)
const weatherState = ref('') // '' | loading | error
async function checkWeather() {
  weatherState.value = 'loading'
  try {
    weather.value = await fetchWeather(location.value)
    weatherState.value = ''
  } catch (err) {
    weather.value = null
    weatherState.value = 'error'
    $q.notify({ type: 'negative', message: "Couldn't get the weather", caption: err.message })
  }
}

async function submit() {
  saving.value = true
  try {
    await save({ apiKey: apiKey.value.trim(), model: model.value, location: location.value.trim() })
    $q.notify({ type: 'positive', message: 'AI settings saved', icon: 'check_circle' })
  } catch (err) {
    $q.notify({ type: 'negative', message: "Couldn't save", caption: err.message })
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.ai-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.ai-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--app-primary-ink);
  text-decoration: none;
}
.ai-link:hover {
  text-decoration: underline;
}
.ai-model-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ai-model {
  flex: 1;
  min-width: 0;
}
.ai-weather {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-top: 28px;
}
.ai-weather-btn {
  padding: 4px 12px;
}
.ai-weather-text {
  font-size: 13.5px;
  color: var(--app-muted);
}
.ai-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--app-border);
  font-size: 12.5px;
}
</style>
