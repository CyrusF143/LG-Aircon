<script setup>
import { computed, ref, watch } from 'vue'
import { CloudSun, ExternalLink, Eye, EyeOff, KeyRound, MapPin, RefreshCw, Save } from 'lucide-vue-next'
import { useAiSettings } from 'src/composables/useAiSettings'
import { toast } from 'src/composables/useToast'
import { DEFAULT_MODELS, listModels } from 'src/lib/gemini'
import { fetchWeather } from 'src/lib/weather'
import { Button, ErrorState, IconButton, Input, Panel, Select, Skeleton } from 'src/components/ui'

/** Gemini API key, model and weather location for AI Insights. */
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
    (apiKey.value.trim() !== settings.value.apiKey || model.value !== settings.value.model || location.value.trim() !== settings.value.location),
)

// ---- Models ----
const models = ref(DEFAULT_MODELS)
const modelsState = ref('') // '' | loading | error
const modelOptions = computed(() => {
  const list = models.value.map((m) => ({ value: m.value, label: m.label }))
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
    toast.error(err.kind === 'auth' ? 'Gemini rejected this API key' : `Couldn't load models`, err.message)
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
    toast.error(`Couldn't get the weather`, err.message)
  }
}

async function submit() {
  saving.value = true
  try {
    await save({ apiKey: apiKey.value.trim(), model: model.value, location: location.value.trim() })
    toast.success('AI settings saved')
  } catch (err) {
    toast.error(`Couldn't save`, err.message)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Panel title="Gemini" description="AI Insights runs on Google Gemini with your own key. Gemini's free tier is enough for daily use.">
    <ErrorState v-if="error && !loaded" inline title="Couldn't load AI settings" :message="error.message" @retry="reload" />
    <div v-else-if="!loaded" class="space-y-4" aria-busy="true">
      <Skeleton class="h-10 w-full" /><Skeleton class="h-10 w-full" /><Skeleton class="h-10 w-full" />
    </div>

    <form v-else class="space-y-5" @submit.prevent="submit">
      <div>
        <Input v-model="apiKey" label="API key" :type="showKey ? 'text' : 'password'" autocomplete="off" placeholder="AIza…">
          <template #leading><KeyRound /></template>
          <template #trailing>
            <IconButton :label="showKey ? 'Hide key' : 'Show key'" size="icon-sm" :tooltip="false" @click="showKey = !showKey">
              <EyeOff v-if="showKey" /><Eye v-else />
            </IconButton>
          </template>
        </Input>
        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noopener noreferrer"
          class="focus-ring mt-1.5 inline-flex items-center gap-1 rounded text-xs font-medium text-blue-600 hover:underline"
        >
          Get a free key in Google AI Studio<ExternalLink class="size-3" aria-hidden="true" />
        </a>
      </div>

      <div class="flex items-end gap-2">
        <Select v-model="model" :options="modelOptions" label="Model" class="min-w-0 flex-1" />
        <IconButton
          label="Reload models for this key"
          variant="outline"
          :loading="modelsState === 'loading'"
          :disabled="!apiKey.trim()"
          @click="loadModels"
        >
          <RefreshCw />
        </IconButton>
      </div>

      <div>
        <Input v-model="location" label="Weather location" hint="City used for outdoor temperature in the AI's analysis.">
          <template #leading><MapPin /></template>
        </Input>
        <div class="mt-2 flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" :loading="weatherState === 'loading'" :disabled="!location.trim()" @click="checkWeather">
            <CloudSun />Check weather
          </Button>
          <span v-if="weather" class="text-sm text-slate-600" aria-live="polite">
            {{ weather.location }}: {{ weather.temperature }}°C, {{ weather.humidity }}% humidity, {{ weather.description.toLowerCase() }}
          </span>
        </div>
      </div>

      <div class="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
        <span v-if="dirty" class="text-xs text-slate-500">Unsaved changes</span>
        <Button type="submit" :loading="saving" :disabled="!dirty"><Save />Save</Button>
      </div>
    </form>
  </Panel>
</template>
