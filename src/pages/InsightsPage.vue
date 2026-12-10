<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { History, Info, MessageSquarePlus, Settings2, Sparkles, Trash2 } from 'lucide-vue-next'
import { COPILOTKIT_RUNTIME_URL } from 'src/config'
import { useDeviceStore } from 'src/stores/deviceStore'
import { useAiSettings } from 'src/composables/useAiSettings'
import { useBills } from 'src/composables/useBills'
import { useChatSessions } from 'src/composables/useChatSessions'
import { useDeviceStatus } from 'src/composables/useDeviceStatus'
import { useEnergyUsage } from 'src/composables/useEnergyUsage'
import { useKnowledgeDocs } from 'src/composables/useKnowledgeDocs'
import { toast } from 'src/composables/useToast'
import { billStats } from 'src/lib/energy'
import { analysisParams, chatRecord, pastSessionsForAi, periodLabel, usageForAi } from 'src/lib/insights'
import { fetchWeather } from 'src/lib/weather'
import { Button, Dialog, EmptyState, ErrorState, IconButton, PageHeader, Panel, Sheet, Skeleton } from 'src/components/ui'
import CopilotChatMount from 'src/components/CopilotChatMount.vue'
import InsightsContext from 'src/components/insights/InsightsContext.vue'
import ChatHistory from 'src/components/insights/ChatHistory.vue'

/**
 * AI Insights: a Gemini chat (CopilotKit) that sees the device's energy for
 * the period last viewed on the Energy page, its live status, saved bills,
 * the weather, recent chats and the knowledge base. Fills the viewport
 * (route meta.fill). Settings live in Settings → AI.
 */

const deviceStore = useDeviceStore()
const ai = useAiSettings()
const knowledge = useKnowledgeDocs()
const chats = useChatSessions()
chats.load()
const { bills } = useBills()
const status = useDeviceStatus()

// ---- Energy for the analysis period ----
const params = computed(() => analysisParams(deviceStore.selectedDateRange, deviceStore.selectedPeriodType))
const period = computed(() => periodLabel(params.value))
const monthly = computed(() => params.value.period === 'MONTHLY')
const usage = useEnergyUsage(params)
const stats = computed(() => billStats(usage.summary.value))
const energyReady = computed(() => !!usage.points.value || !!usage.error.value)

// ---- Weather ----
const weather = ref(null)
const weatherLoading = ref(false)
watch(
  () => ai.settings.value?.location,
  async (location) => {
    if (location === undefined) return
    weatherLoading.value = true
    try {
      weather.value = await fetchWeather(location)
    } catch {
      weather.value = null
    } finally {
      weatherLoading.value = false
    }
  },
  { immediate: true },
)

// ---- Readable context for the AI ----
const context = computed(() => ({
  energyStats: stats.value,
  dailyUsage: usageForAi(usage.points.value, params.value.period),
  deviceStatus: status.raw.value,
  billHistory: bills.value.map((b) => Object.fromEntries(Object.entries(b).filter(([k]) => k !== 'id'))),
  weather: weather.value,
  pastSessions: pastSessionsForAi(chats.sessions.value),
  knowledgeDocs: knowledge.docs.value.map((d) => ({ fileName: d.fileName, kind: d.kind, chunks: d.chunks || [] })),
}))

// ---- Sessions ----
const chat = ref(null) // CopilotChatMount
const sessionId = ref(null) // continuing a saved chat
const summary = ref(null) // older saved chats carry a summary
let savedCount = 0 // messages already saved for this chat
const saving = ref(false)

/** Save the conversation if it has new messages. Returns false if saving failed. */
async function saveCurrent(messages = chat.value?.saveHistory() || [], { quiet = false } = {}) {
  const record = chatRecord(messages, { period: period.value, deviceName: deviceStore.selectedDevice?.name })
  if (!record || messages.length === savedCount) return true
  saving.value = true
  try {
    sessionId.value = await chats.save(sessionId.value, record)
    savedCount = messages.length
    if (!quiet) toast.success('Chat saved to history')
    return true
  } catch (err) {
    toast.error(`Couldn't save the chat`, err.message)
    return false
  } finally {
    saving.value = false
  }
}

function reset() {
  chat.value?.loadHistory([])
  sessionId.value = null
  summary.value = null
  savedCount = 0
}

async function newChat() {
  if (await saveCurrent()) reset()
}

const historyOpen = ref(false)
async function openSession(s) {
  if (s.id === sessionId.value) {
    historyOpen.value = false
    return
  }
  if (!(await saveCurrent(undefined, { quiet: true }))) return
  const messages = (s.messages || []).map((m) => ({ ...m }))
  chat.value?.loadHistory(messages)
  sessionId.value = s.id
  summary.value = s.summary || null
  savedCount = messages.length
  historyOpen.value = false
}

const pendingDelete = ref(null)
const deleting = ref(false)
async function confirmDelete() {
  deleting.value = true
  try {
    await chats.remove(pendingDelete.value.id)
    if (pendingDelete.value.id === sessionId.value) reset()
    toast.success('Chat deleted')
    pendingDelete.value = null
  } catch (err) {
    toast.error(`Couldn't delete the chat`, err.message)
  } finally {
    deleting.value = false
  }
}

// Leaving the page saves the chat. Read the messages now: the React chat
// unmounts with this page.
onBeforeUnmount(() => {
  const messages = chat.value?.saveHistory() || []
  if (chatRecord(messages) && messages.length !== savedCount) saveCurrent(messages, { quiet: true })
})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <PageHeader title="AI Insights" subtitle="Ask about your aircon's energy use, settings and bills." class="mb-4 sm:mb-6">
      <template #actions>
        <Button variant="outline" class="lg:hidden" @click="historyOpen = true"><History />Chats</Button>
        <Button v-if="ai.hasKey.value" :loading="saving" :disabled="saving" @click="newChat"><MessageSquarePlus />New chat</Button>
        <IconButton label="AI settings" variant="outline" :as="RouterLink" to="/settings?tab=ai"><Settings2 /></IconButton>
      </template>
    </PageHeader>

    <div class="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <!-- Chat -->
      <section aria-label="Chat" class="panel flex min-h-[28rem] flex-col overflow-hidden p-0 lg:min-h-0">
        <ErrorState
          v-if="ai.error.value && !ai.loaded.value"
          title="Couldn't load your AI settings"
          :message="ai.error.value.message"
          :retrying="ai.loading.value"
          class="flex-1"
          @retry="ai.reload"
        />
        <div v-else-if="!ai.loaded.value" class="flex flex-1 flex-col justify-end gap-3 p-6" aria-busy="true">
          <Skeleton class="h-10 w-2/3 rounded-2xl" />
          <Skeleton class="ml-auto h-10 w-1/2 rounded-2xl" />
          <Skeleton class="h-16 w-full rounded-2xl" />
        </div>

        <EmptyState
          v-else-if="!ai.hasKey.value"
          :icon="Sparkles"
          title="Set up AI Insights"
          description="Add your free Gemini API key in Settings. The AI then looks at your usage, bills and the weather to suggest ways to save."
          class="flex-1"
        >
          <Button :as="RouterLink" to="/settings?tab=ai"><Settings2 />Open AI settings</Button>
        </EmptyState>

        <div v-else-if="!energyReady" class="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-slate-500" aria-busy="true">
          <Sparkles class="size-6 animate-pulse text-blue-600" aria-hidden="true" />Loading your energy data…
        </div>

        <template v-else>
          <p
            v-if="usage.error.value"
            class="flex items-start gap-2 border-b border-amber-100 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
          >
            <Info class="mt-px size-4 shrink-0" aria-hidden="true" />
            Couldn't load energy for {{ period }}, so the AI can't see it. {{ usage.error.value.message }}
          </p>
          <div v-if="summary" class="border-b border-slate-100 bg-slate-50 px-4 py-3">
            <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Earlier summary</p>
            <p class="mt-1 line-clamp-4 text-sm text-slate-700">{{ summary }}</p>
          </div>
          <CopilotChatMount
            ref="chat"
            :api-key="ai.settings.value.apiKey"
            :model="ai.settings.value.model"
            :runtime-url="COPILOTKIT_RUNTIME_URL"
            :energy-stats="context.energyStats"
            :daily-usage="context.dailyUsage"
            :device-status="context.deviceStatus"
            :bill-history="context.billHistory"
            :weather="context.weather"
            :past-sessions="context.pastSessions"
            :knowledge-docs="context.knowledgeDocs"
          />
        </template>
      </section>

      <!-- Rail (lg+) -->
      <aside class="hidden min-h-0 flex-col gap-6 overflow-y-auto lg:flex" aria-label="Chat details">
        <Panel title="What the AI sees" title-as="h2" padding="p-5">
          <InsightsContext
            :device-name="deviceStore.selectedDevice?.name"
            :period="period"
            :monthly="monthly"
            :weather="weather"
            :weather-loading="weatherLoading"
            :stats="stats"
            :stats-loading="usage.loading.value"
          />
        </Panel>
        <Panel title="Chats" padding="p-3 pt-5 [&>header]:px-2">
          <ChatHistory
            :sessions="chats.sessions.value"
            :loaded="chats.loaded.value"
            :error="chats.error.value"
            :active-id="sessionId"
            @open="openSession"
            @delete="pendingDelete = $event"
            @retry="chats.load"
          />
        </Panel>
      </aside>
    </div>

    <!-- Phones and tablets: details + chats in a sheet -->
    <Sheet v-model:open="historyOpen" side="right" title="Chats">
      <div class="space-y-6 p-4">
        <ChatHistory
          :sessions="chats.sessions.value"
          :loaded="chats.loaded.value"
          :error="chats.error.value"
          :active-id="sessionId"
          @open="openSession"
          @delete="pendingDelete = $event"
          @retry="chats.load"
        />
        <section class="border-t border-slate-100 pt-5">
          <h3 class="mb-3 text-sm font-semibold text-ink">What the AI sees</h3>
          <InsightsContext
            :device-name="deviceStore.selectedDevice?.name"
            :period="period"
            :monthly="monthly"
            :weather="weather"
            :weather-loading="weatherLoading"
            :stats="stats"
            :stats-loading="usage.loading.value"
          />
        </section>
      </div>
    </Sheet>

    <Dialog
      :open="!!pendingDelete"
      title="Delete chat?"
      description="It will be removed from your history and the AI won't recall it. This can't be undone."
      @update:open="(v) => !v && !deleting && (pendingDelete = null)"
    >
      <template #footer>
        <Button variant="outline" :disabled="deleting" @click="pendingDelete = null">Cancel</Button>
        <Button variant="destructive" :loading="deleting" @click="confirmDelete"><Trash2 />Delete</Button>
      </template>
    </Dialog>
  </div>
</template>
