<template>
  <q-page :style-fn="fillHeight" class="ai-page">
    <div class="app-container ai-shell fade-up">
      <PageHeader class="ai-head" title="AI Insights" :subtitle="$q.screen.lt.sm ? '' : deviceName === deviceType ? deviceName : `${deviceName} · ${deviceType}`">
        <template #status>
          <StatusPill v-if="$q.screen.gt.xs" label="Gemini" tone="ai" icon="auto_awesome" />
        </template>
        <template #actions>
          <q-btn flat round icon="history" class="text-muted" aria-label="Chat history" @click="showHistoryDrawer = true; fetchChatSessions()">
            <q-tooltip>Chat history</q-tooltip>
          </q-btn>
          <q-btn flat round icon="tune" class="text-muted" aria-label="AI settings" @click="showApiKeyDialog = true">
            <q-tooltip>AI settings</q-tooltip>
          </q-btn>
          <q-btn unelevated color="accent" icon="add_comment" :label="$q.screen.gt.xs ? 'New chat' : undefined" aria-label="New chat" :loading="compacting" @click="resetChat" />
        </template>
      </PageHeader>

      <div class="ai-grid">
        <!-- Context rail -->
        <aside class="app-panel ai-context" :class="{ 'ai-context--open': showContext }">
          <button type="button" class="ai-context-toggle lt-md" :aria-expanded="showContext ? 'true' : 'false'" @click="showContext = !showContext">
            <q-icon name="insights" size="18px" />
            <span class="ai-context-toggle-text">
              <b>{{ formatAnalysisPeriod() }}</b>
              <template v-if="energyStats"> · {{ energyStats.total }} kWh</template>
              <template v-if="currentWeather"> · {{ currentWeather.temperature }}°C</template>
            </span>
            <q-icon :name="showContext ? 'expand_less' : 'expand_more'" size="20px" />
          </button>

          <div class="ai-context-body">
            <div>
              <div class="eyebrow">What the AI sees</div>
              <div class="ai-period">
                <q-icon name="calendar_month" size="18px" />
                {{ formatAnalysisPeriod() }}
              </div>
            </div>

            <div v-if="energyStats" class="ai-stats">
              <div class="ai-stat">
                <IconTile icon="bolt" tone="energy" size="sm" />
                <div>
                  <NumberFigure :value="energyStats.total" unit="kWh" size="sm" />
                  <div class="ai-stat-label">Total use</div>
                </div>
              </div>
              <div class="ai-stat">
                <IconTile icon="trending_up" tone="cost" size="sm" />
                <div>
                  <NumberFigure :value="energyStats.average" unit="kWh" size="sm" />
                  <div class="ai-stat-label">Daily average</div>
                </div>
              </div>
              <div class="ai-stat">
                <IconTile icon="event_available" tone="ai" size="sm" />
                <div>
                  <NumberFigure :value="energyStats.daysActive" size="sm" />
                  <div class="ai-stat-label">Days active</div>
                </div>
              </div>
              <div class="ai-stat">
                <IconTile icon="local_fire_department" tone="peak" size="sm" />
                <div>
                  <NumberFigure :value="energyStats.maxDayKwh" unit="kWh" size="sm" />
                  <div class="ai-stat-label">Peak day</div>
                </div>
              </div>
            </div>
            <div v-else class="ai-stats">
              <q-skeleton v-for="i in 4" :key="i" type="rect" height="44px" />
            </div>

            <div class="ai-weather">
              <template v-if="currentWeather">
                <IconTile icon="partly_cloudy_day" tone="temp" size="sm" />
                <div class="ai-weather-text">
                  <div class="ai-weather-main">{{ currentWeather.temperature }}°C · {{ currentWeather.humidity }}% humidity</div>
                  <div class="ai-weather-sub">{{ currentWeather.location }} · {{ currentWeather.description }}</div>
                </div>
              </template>
              <template v-else-if="loadingWeather">
                <q-spinner-dots color="grey-5" size="20px" />
                <span class="text-muted">Getting weather…</span>
              </template>
              <template v-else>
                <IconTile icon="cloud_off" tone="neutral" size="sm" />
                <span class="text-muted">Weather unavailable</span>
              </template>
            </div>

            <div v-if="currentSessionSummary" class="ai-summary">
              <div class="ai-summary-head"><q-icon name="summarize" size="16px" />Previous session</div>
              <div class="ai-summary-text">{{ currentSessionSummary }}</div>
            </div>
          </div>
        </aside>

        <!-- Chat -->
        <section class="app-panel ai-chat" aria-label="AI chat">
          <EmptyState
            v-if="!hasApiKey"
            icon="key"
            tone="ai"
            title="Add your Gemini API key"
            text="The AI uses Google Gemini to read your usage, bills and weather and suggest ways to save."
          >
            <q-btn unelevated color="accent" icon="tune" label="Open AI settings" @click="showApiKeyDialog = true" />
          </EmptyState>

          <div v-else-if="!energyStats" class="ai-waiting">
            <q-spinner-dots color="accent" size="40px" />
            <div class="text-muted">Loading your device's energy data…</div>
          </div>

          <CopilotChatMount
            v-else
            ref="copilotMount"
            class="ai-copilot"
            :api-key="apiKeyInput"
            :model="selectedModel"
            :runtime-url="runtimeUrl"
            :energy-stats="energyStats"
            :daily-usage="dailyUsageForAI"
            :device-status="deviceStatus"
            :bill-history="billHistory"
            :weather="currentWeather"
            :past-sessions="pastSessionsForAI"
            :knowledge-docs="knowledgeContextForAI"
          />
        </section>
      </div>
    </div>

    <!-- Chat history -->
    <q-drawer v-model="showHistoryDrawer" side="right" overlay behavior="mobile" :width="340" class="history-drawer">
      <div class="history-head">
        <div class="history-title"><q-icon name="history" size="20px" />Chat history</div>
        <q-btn flat round dense icon="close" aria-label="Close chat history" class="text-muted" @click="showHistoryDrawer = false" />
      </div>
      <div class="history-body">
        <div v-if="loadingHistory" class="flex flex-center q-pa-lg">
          <q-spinner-dots color="accent" size="32px" />
        </div>
        <EmptyState v-else-if="chatSessions.length === 0" compact icon="chat_bubble" tone="ai" title="No saved chats yet" text="Chats are saved when you start a new one." />
        <div v-else class="history-list">
          <article v-for="session in chatSessions" :key="session.id" class="history-card">
            <div class="history-card-top">
              <div>
                <div class="history-date">{{ formatSessionDate(session.savedAt) }}</div>
                <div v-if="session.period" class="history-period">
                  <q-icon name="calendar_month" size="13px" />{{ session.period }}
                </div>
              </div>
              <q-btn flat round dense icon="delete" size="sm" class="text-muted" aria-label="Delete chat" @click.stop="deleteSession(session)" />
            </div>
            <div class="history-preview">{{ session.preview }}</div>
            <div v-if="session.summary" class="history-summary">{{ session.summary.slice(0, 120) }}…</div>
            <q-btn unelevated color="accent" label="Continue chat" icon="chat" size="sm" class="full-width q-mt-sm" @click="loadSession(session)" />
          </article>
        </div>
      </div>
    </q-drawer>

    <!-- Settings -->
    <q-dialog v-model="showApiKeyDialog" :maximized="$q.screen.lt.sm" transition-show="slide-up" transition-hide="slide-down">
      <DialogShell title="AI settings" subtitle="Google Gemini, weather and knowledge files" icon="tune" tone="ai" width="560px">
        <template #top>
          <q-tabs v-model="settingsTab" dense active-color="accent" indicator-color="accent" align="justify" class="settings-tabs">
            <q-tab name="general" icon="settings" label="General" />
            <q-tab name="knowledge" icon="menu_book" label="Knowledge" />
          </q-tabs>
        </template>

        <q-tab-panels v-model="settingsTab" animated class="settings-panels">
          <q-tab-panel name="general" class="q-pa-none settings-panel">
            <p class="settings-intro">Gemini's free tier is enough for this app. A default key is set; change it if you have your own.</p>

            <q-input v-model="apiKeyInput" label="Google Gemini API key" type="password" outlined hint="Default key provided. Change if needed.">
              <template #prepend><q-icon name="key" /></template>
            </q-input>

            <q-select
              v-model="selectedModel"
              :options="availableModels"
              label="AI model"
              outlined
              emit-value
              map-options
              :loading="loadingModels"
            >
              <template #prepend><q-icon name="neurology" /></template>
              <template #append>
                <q-btn flat dense round icon="refresh" size="sm" aria-label="Refresh models" :loading="loadingModels" @click.stop="fetchAvailableModels">
                  <q-tooltip>Refresh available models</q-tooltip>
                </q-btn>
              </template>
              <template #option="scope">
                <q-item v-bind="scope.itemProps">
                  <q-item-section>
                    <q-item-label>{{ scope.opt.label }}</q-item-label>
                    <q-item-label caption>{{ scope.opt.description }}</q-item-label>
                  </q-item-section>
                </q-item>
              </template>
            </q-select>

            <q-input v-model="locationInput" label="Weather location" outlined hint="City used to get the outdoor temperature">
              <template #prepend><q-icon name="location_on" /></template>
              <template #append>
                <q-btn flat dense round icon="thermostat" size="sm" aria-label="Test location" :loading="loadingWeather" @click.stop="fetchWeatherData">
                  <q-tooltip>Test location &amp; get weather</q-tooltip>
                </q-btn>
              </template>
            </q-input>

            <div v-if="currentWeather" class="settings-note settings-note--info">
              <q-icon name="partly_cloudy_day" size="18px" />
              {{ currentWeather.location }}: {{ currentWeather.temperature }}°C, {{ currentWeather.humidity }}% humidity — {{ currentWeather.description }}
            </div>
            <div v-if="hasApiKey" class="settings-note settings-note--ok">
              <q-icon name="check_circle" size="18px" />
              <div>
                API key is set (1,500 free requests a day).
                <div class="text-caption">Model: {{ availableModels.find(m => m.value === selectedModel)?.label }}</div>
              </div>
            </div>
          </q-tab-panel>

          <q-tab-panel name="knowledge" class="q-pa-none settings-panel">
            <p class="settings-intro">
              Upload manuals, guides or notes (PDF, DOCX, image) so the AI can use them, e.g. to explain an error code.
            </p>
            <q-file
              v-model="knowledgeFileInput"
              label="Choose a file to upload"
              outlined
              accept=".pdf,.doc,.docx,image/*"
              :disable="uploadingDoc"
              @update:model-value="uploadKnowledgeDoc"
            >
              <template #prepend><q-icon name="attach_file" /></template>
            </q-file>
            <div v-if="uploadingDoc">
              <q-linear-progress indeterminate color="accent" rounded class="q-mb-xs" />
              <div class="text-caption text-muted">{{ uploadStep }}</div>
            </div>
            <div v-if="loadingKnowledgeDocs" class="flex flex-center q-pa-md">
              <q-spinner-dots color="accent" size="28px" />
            </div>
            <EmptyState v-else-if="knowledgeDocs.length === 0" compact icon="menu_book" tone="ai" title="No documents yet" />
            <q-list v-else class="doc-list">
              <q-item v-for="doc in knowledgeDocs" :key="doc.id" class="doc-item">
                <q-item-section avatar>
                  <IconTile
                    :icon="doc.kind === 'pdf' ? 'picture_as_pdf' : doc.kind === 'docx' ? 'description' : doc.kind === 'image' ? 'image' : 'draft'"
                    tone="ai"
                    size="sm"
                  />
                </q-item-section>
                <q-item-section>
                  <q-item-label lines="1">{{ doc.fileName }}</q-item-label>
                  <q-item-label caption>{{ formatFileSize(doc.sizeBytes) }} · {{ formatSessionDate(doc.uploadedAt) }}</q-item-label>
                </q-item-section>
                <q-item-section side>
                  <div class="row items-center no-wrap">
                    <q-btn flat round dense icon="visibility" aria-label="View" @click="viewKnowledgeDoc(doc)">
                      <q-tooltip>View</q-tooltip>
                    </q-btn>
                    <q-btn flat round dense icon="delete" aria-label="Delete" class="text-muted" @click="deleteKnowledgeDoc(doc)">
                      <q-tooltip>Delete</q-tooltip>
                    </q-btn>
                  </div>
                </q-item-section>
              </q-item>
            </q-list>
          </q-tab-panel>
        </q-tab-panels>

        <template #actions>
          <q-btn v-if="settingsTab === 'general' && hasApiKey" flat label="Reset to defaults" class="text-muted" @click="resetToDefaults" />
          <q-space v-if="$q.screen.gt.xs" />
          <q-btn v-close-popup flat label="Cancel" class="text-muted" />
          <q-btn v-if="settingsTab === 'general'" unelevated label="Save settings" color="accent" @click="saveApiKey" />
        </template>
      </DialogShell>
    </q-dialog>

    <!-- Saving -->
    <q-dialog v-model="compacting" persistent>
      <DialogShell title="Saving chat" icon="cloud_upload" tone="ai" width="360px" :closable="false">
        <div class="saving-body">
          <q-spinner-dots color="accent" size="36px" />
          <div class="saving-step">{{ savingStep }}</div>
          <div class="text-muted text-caption">Saving your conversation so you can continue it later…</div>
        </div>
      </DialogShell>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { useDeviceStore } from 'src/stores/deviceStore';
import { useAuthStore } from 'src/stores/authStore';
import { auth, firestore } from 'src/boot/firebase';
import { collection, getDocs, addDoc, updateDoc, query, orderBy, deleteDoc, doc } from 'firebase/firestore';
import PageHeader from 'src/components/ui/PageHeader.vue';
import StatusPill from 'src/components/ui/StatusPill.vue';
import IconTile from 'src/components/ui/IconTile.vue';
import NumberFigure from 'src/components/ui/NumberFigure.vue';
import EmptyState from 'src/components/ui/EmptyState.vue';
import DialogShell from 'src/components/ui/DialogShell.vue';
import CopilotChatMount from 'src/components/CopilotChatMount.vue';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';
import { chunkText, embedTexts } from 'src/copilot/embeddingUtils.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const route = useRoute();
const router = useRouter();
const $q = useQuasar();
const deviceStore = useDeviceStore();
const authStore = useAuthStore();

// Device info from route
const deviceId = ref(route.params.deviceId || deviceStore.selectedDevice?.deviceId || '');
// Opened from the dashboard (query) or from the navigation (selected device).
const deviceName = ref(route.query.name || deviceStore.selectedDevice?.name || 'Device');
const deviceType = ref(route.query.type || deviceStore.selectedDevice?.type || 'Unknown');

// Phones: the context rail is collapsed by default.
const showContext = ref(false);
// Fill the window below the header (and above the phone tab bar).
const fillHeight = (offset, height) => ({ height: `${height - offset}px` });

// API Configuration
const baseUrl = 'https://api-kic.lgthinq.com';
const patToken = ref('');
const country = ref('PH');
const clientId = 'quasar-dashboard-001';
const apiKey = 'v6GFvkweNo7DK7yD3ylIZ9w52aKBU0eJ7wLXkSR3';

// CopilotKit chat mount + runtime endpoint
const copilotMount = ref(null);
const runtimeUrl = process.env.COPILOTKIT_RUNTIME_URL || 'http://localhost:4000/api/copilotkit';
const knowledgeApiUrl = process.env.KNOWLEDGE_API_URL || 'http://localhost:4000/api/knowledge';

// Settings dialog tab
const settingsTab = ref('general');

// Chat history
const showHistoryDrawer = ref(false);
const chatSessions = ref([]);
const loadingHistory = ref(false);

// Most recent saved sessions, trimmed, fed to the AI as context so it can
// recall things the user already mentioned in earlier conversations
// (e.g. "You previously mentioned you already cleaned the filter").
const pastSessionsForAI = computed(() =>
  chatSessions.value.slice(0, 5).map(s => ({
    period: s.period,
    savedAt: s.savedAt,
    messages: (s.messages || []).slice(-30)
  }))
);
const compacting = ref(false);
const savingStep = ref(''); // shown in the saving dialog
const currentSessionSummary = ref(null); // summary from a loaded previous session
const currentSessionId = ref(null); // Firestore doc ID if continuing an existing session

// Energy state
const energyStats = ref(null);
const deviceStatus = ref(null);
const energyData = ref([]);
const periodType = ref('DAILY');

// Per-day (or per-month) usage breakdown fed to the AI as context — energyStats
// is only the aggregate summary (total/average/peak), so without this the AI
// can't answer questions about a specific day or compare individual periods.
const dailyUsageForAI = computed(() =>
  energyData.value.map(item => {
    const d = item.usedDate;
    const label = periodType.value === 'DAILY'
      ? `${d.substring(4, 6)}/${d.substring(6, 8)}`
      : `${d.substring(0, 4)}/${d.substring(4, 6)}`;
    return { date: label, kwh: (item.energyUsage / 1000).toFixed(2) };
  })
);

// Bill history from Firestore
const billHistory = ref([]);

const fetchBillHistory = async () => {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const q = query(collection(firestore, 'users', uid, 'bills'), orderBy('savedAt', 'desc'));
    const snapshot = await getDocs(q);
    billHistory.value = snapshot.docs.map(d => d.data());
  } catch {
    // non-critical, silently skip
  }
};

// Knowledge base: user-uploaded manuals/docs/images the AI can reference
const knowledgeDocs = ref([]);
const loadingKnowledgeDocs = ref(false);
const knowledgeFileInput = ref(null);
const uploadingDoc = ref(false);
const uploadStep = ref('');
const MAX_EXTRACT_CHARS = 20000;

// Trimmed view fed to the AI as readable context — only what it needs to
// rank/retrieve relevant chunks, not the Firestore/Storage bookkeeping fields.
const knowledgeContextForAI = computed(() =>
  knowledgeDocs.value.map(d => ({ fileName: d.fileName, kind: d.kind, chunks: d.chunks || [] }))
);

const classifyFile = (file) => {
  const name = file.name.toLowerCase();
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (name.endsWith('.docx') || name.endsWith('.doc')) return 'docx';
  if (file.type.startsWith('image/')) return 'image';
  return 'other';
};

const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  const kb = bytes / 1024;
  return kb < 1024 ? `${kb.toFixed(1)} KB` : `${(kb / 1024).toFixed(1)} MB`;
};

// Extracts plain text from PDF/DOCX so it can be handed to the AI as
// context. Images are stored but not OCR'd — kept out of scope for now.
const extractTextFromFile = async (file, kind) => {
  if (kind === 'pdf') {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map(item => item.str).join(' ') + '\n';
      if (text.length >= MAX_EXTRACT_CHARS) break;
    }
    return text.slice(0, MAX_EXTRACT_CHARS);
  }
  if (kind === 'docx') {
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return result.value.slice(0, MAX_EXTRACT_CHARS);
  }
  return null;
};

const fetchKnowledgeDocs = async () => {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  loadingKnowledgeDocs.value = true;
  try {
    const q = query(collection(firestore, 'users', uid, 'knowledgeDocs'), orderBy('uploadedAt', 'desc'));
    const snap = await getDocs(q);
    knowledgeDocs.value = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.error('Failed to fetch knowledge docs:', e);
  } finally {
    loadingKnowledgeDocs.value = false;
  }
};

const uploadKnowledgeDoc = async (file) => {
  if (!file) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  uploadingDoc.value = true;
  try {
    const kind = classifyFile(file);

    uploadStep.value = 'Extracting text...';
    let extractedText = null;
    try {
      extractedText = await extractTextFromFile(file, kind);
    } catch (e) {
      console.error('Text extraction failed:', e);
      $q.notify({ type: 'warning', message: 'Could not extract text — the file will still be stored', caption: e.message });
    }

    let chunks = [];
    if (extractedText) {
      uploadStep.value = 'Embedding content...';
      try {
        const texts = chunkText(extractedText);
        const embeddings = await embedTexts(texts, apiKeyInput.value, 'RETRIEVAL_DOCUMENT');
        chunks = texts.map((text, index) => ({ index, text, embedding: embeddings[index] }));
      } catch (e) {
        console.error('Embedding failed:', e);
        $q.notify({ type: 'warning', message: 'Could not index content for AI search — the file will still be stored', caption: e.message });
      }
    }

    uploadStep.value = 'Uploading file...';
    const formData = new FormData();
    formData.append('file', file);
    formData.append('uid', uid);
    const uploadRes = await fetch(`${knowledgeApiUrl}/upload`, { method: 'POST', body: formData });
    if (!uploadRes.ok) throw new Error((await uploadRes.json()).error || 'Upload failed');
    const { path } = await uploadRes.json();

    uploadStep.value = 'Saving...';
    await addDoc(collection(firestore, 'users', uid, 'knowledgeDocs'), {
      fileName: file.name,
      mimeType: file.type,
      kind,
      storagePath: path,
      chunks,
      sizeBytes: file.size,
      uploadedAt: new Date().toISOString()
    });

    await fetchKnowledgeDocs();
    $q.notify({ type: 'positive', message: 'Document uploaded', icon: 'check_circle' });
  } catch (e) {
    console.error('Failed to upload knowledge doc:', e);
    $q.notify({ type: 'negative', message: 'Failed to upload document', caption: e.message });
  } finally {
    uploadingDoc.value = false;
    uploadStep.value = '';
    knowledgeFileInput.value = null;
  }
};

const viewKnowledgeDoc = async (docItem) => {
  try {
    const res = await fetch(`${knowledgeApiUrl}/signed-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: docItem.storagePath })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Could not open file');
    const { url } = await res.json();
    window.open(url, '_blank');
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Failed to open document', caption: e.message });
  }
};

const deleteKnowledgeDoc = async (docItem) => {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await fetch(`${knowledgeApiUrl}/file`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: docItem.storagePath })
    });
    await deleteDoc(doc(firestore, 'users', uid, 'knowledgeDocs', docItem.id));
    knowledgeDocs.value = knowledgeDocs.value.filter(d => d.id !== docItem.id);
    $q.notify({ type: 'positive', message: 'Document deleted', icon: 'delete' });
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Failed to delete document', caption: e.message });
  }
};

// API Key Management
const showApiKeyDialog = ref(false);
const apiKeyInput = ref('');
const hasApiKey = ref(false);
const selectedModel = ref('gemini-flash-latest');

const availableModels = ref([
  {
    label: 'Gemini Flash (Recommended)',
    value: 'gemini-flash-latest',
    description: '⚡ Fastest • Best for daily use • FREE'
  },
  {
    label: 'Gemini Pro',
    value: 'gemini-pro-latest',
    description: '🎯 Best quality • Slower • FREE'
  }
]);
const loadingModels = ref(false);

// Location & Weather
const defaultLocation = 'Tarlac City, Tarlac';
const locationInput = ref(defaultLocation);
const currentWeather = ref(null);
const loadingWeather = ref(false);

const weatherCodeToDesc = (code) => {
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code <= 48) return 'Foggy';
  if (code <= 55) return 'Drizzle';
  if (code <= 67) return 'Rainy';
  if (code <= 82) return 'Rain showers';
  if (code <= 99) return 'Thunderstorm';
  return 'Unknown';
};

const fetchWeatherData = async () => {
  loadingWeather.value = true;
  try {
    const location = locationInput.value || defaultLocation;

    // Open-Meteo geocoding works best with just the city name (no province).
    // Try full string first, then fall back to the part before the first comma.
    const searchTerms = [location];
    const cityOnly = location.split(',')[0].trim();
    if (cityOnly !== location) searchTerms.push(cityOnly);

    let place = null;
    for (const term of searchTerms) {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(term)}&count=5&language=en`
      );
      const geoData = await geoRes.json();
      // Prefer a result from the Philippines (country_code PH)
      place = geoData.results?.find(r => r.country_code === 'PH') || geoData.results?.[0];
      if (place) break;
    }

    if (!place) {
      throw new Error(`Location "${location}" not found`);
    }

    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code`
    );
    const weatherData = await weatherRes.json();
    const cur = weatherData.current;
    currentWeather.value = {
      location: place.name,
      temperature: cur.temperature_2m,
      humidity: cur.relative_humidity_2m,
      description: weatherCodeToDesc(cur.weather_code)
    };
  } catch (error) {
    console.error('Weather fetch error:', error);
    currentWeather.value = null;
    $q.notify({
      type: 'warning',
      message: 'Could not fetch weather data',
      caption: error.message
    });
  } finally {
    loadingWeather.value = false;
  }
};

// Generate random message ID
const generateMessageId = () => {
  return Math.random().toString(36).substring(2, 24);
};

// Fetch device data
const fetchDeviceData = async () => {
  try {
    // Fetch device status
    const statusResponse = await fetch(`${baseUrl}/devices/${deviceId.value}/state`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${patToken.value}`,
        'x-message-id': generateMessageId(),
        'x-country': country.value,
        'x-client-id': clientId,
        'x-api-key': apiKey
      }
    });
    const statusData = await statusResponse.json();
    if (statusData.response) {
      deviceStatus.value = statusData.response;
    }

    // Get date range from deviceStore (passed from DeviceDashboard)
    const savedDateRange = deviceStore.selectedDateRange;
    const savedPeriodType = deviceStore.selectedPeriodType || 'DAILY';

    let startDate, endDate;

    if (savedDateRange?.startDate && savedDateRange?.endDate) {
      // Use the date range from the dashboard
      startDate = savedDateRange.startDate;
      endDate = savedDateRange.endDate;
      periodType.value = savedPeriodType;
    } else {
      // Fallback to current month
      const today = new Date();
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      startDate = formatDateForAPI(firstDay);
      endDate = formatDateForAPI(today);
      periodType.value = 'DAILY';
    }

    const energyResponse = await fetch(
      `${baseUrl}/devices/energy/${deviceId.value}/usage?period=${periodType.value}&startDate=${startDate}&endDate=${endDate}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${patToken.value}`,
          'x-message-id': generateMessageId(),
          'x-country': country.value,
          'x-client-id': clientId,
          'x-api-key': apiKey
        }
      }
    );

    const energyDataResponse = await energyResponse.json();
    if (energyDataResponse.response?.result?.dataList) {
      energyData.value = energyDataResponse.response.result.dataList;
      calculateEnergyStats();
    }
  } catch (error) {
    console.error('Error fetching device data:', error);
    $q.notify({
      type: 'warning',
      message: 'Could not load all device data',
      caption: 'Some features may be limited'
    });
  }
};

// Format analysis period for display
const formatAnalysisPeriod = () => {
  const savedDateRange = deviceStore.selectedDateRange;
  const savedPeriodType = deviceStore.selectedPeriodType || 'DAILY';

  if (!savedDateRange) {
    return 'Current Month';
  }

  if (savedPeriodType === 'DAILY') {
    const start = savedDateRange.startDate;
    const end = savedDateRange.endDate;
    return `${start.substring(4,6)}/${start.substring(6,8)} - ${end.substring(4,6)}/${end.substring(6,8)}`;
  } else {
    const start = savedDateRange.startDate;
    const end = savedDateRange.endDate;
    return `${start.substring(0,4)}/${start.substring(4,6)} - ${end.substring(0,4)}/${end.substring(4,6)}`;
  }
};

// Format date for API
const formatDateForAPI = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
};

// Calculate energy statistics
const calculateEnergyStats = () => {
  if (energyData.value.length === 0) return;

  const totalEnergy = energyData.value.reduce((sum, day) => sum + day.energyUsage, 0);
  const daysWithUsage = energyData.value.filter(day => day.energyUsage > 0).length;
  const avgDaily = daysWithUsage > 0 ? totalEnergy / daysWithUsage : 0;
  const maxDay = energyData.value.reduce((max, day) =>
    day.energyUsage > max.energyUsage ? day : max, energyData.value[0]
  );

  energyStats.value = {
    total: (totalEnergy / 1000).toFixed(2),
    average: (avgDaily / 1000).toFixed(2),
    daysActive: daysWithUsage,
    maxDayKwh: (maxDay.energyUsage / 1000).toFixed(2)
  };
};

// Fetch available models from Gemini API
const fetchAvailableModels = async () => {
  if (!apiKeyInput.value) return;
  const geminiApiKey = apiKeyInput.value;

  loadingModels.value = true;
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      method: 'GET',
      headers: {
        'X-goog-api-key': geminiApiKey
      }
    });

    if (response.ok) {
      const data = await response.json();

      // Filter only models that support generateContent
      const contentModels = data.models?.filter(model =>
        model.supportedGenerationMethods?.includes('generateContent')
      ) || [];

      if (contentModels.length > 0) {
        availableModels.value = contentModels.map(model => ({
          label: model.displayName || model.name.split('/').pop(),
          value: model.name.split('/').pop(), // Extract model name from "models/gemini-pro"
          description: model.description || 'Google Gemini Model'
        }));

        // Set first model as default if current selection is invalid
        if (!availableModels.value.find(m => m.value === selectedModel.value)) {
          selectedModel.value = availableModels.value[0].value;
        }

        $q.notify({
          type: 'positive',
          message: `Loaded ${contentModels.length} available models`,
          icon: 'check_circle'
        });
      }
    }
  } catch (error) {
    console.error('Error fetching models:', error);
    $q.notify({
      type: 'warning',
      message: 'Could not fetch available models',
      caption: 'Using default models'
    });
  } finally {
    loadingModels.value = false;
  }
};

// Save the current CopilotKit transcript (raw, no AI compaction) to Firestore
const saveCurrentSession = async () => {
  if (!copilotMount.value) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const messages = copilotMount.value.saveHistory();
  if (messages.length < 2) return;

  compacting.value = true;
  savingStep.value = 'Saving to chat history...';
  try {
    const firstAiMsg = messages.find(m => m.role === 'model');
    const preview = firstAiMsg?.text?.slice(0, 100) || '';

    const sessionData = {
      messages,
      preview,
      period: formatAnalysisPeriod(),
      deviceName: deviceName.value,
      savedAt: new Date().toISOString()
    };

    if (currentSessionId.value) {
      await updateDoc(doc(firestore, 'users', uid, 'aiChats', currentSessionId.value), sessionData);
    } else {
      const newDoc = await addDoc(collection(firestore, 'users', uid, 'aiChats'), sessionData);
      currentSessionId.value = newDoc.id;
    }

    savingStep.value = 'Saved!';
    await fetchChatSessions();
    $q.notify({ type: 'positive', message: 'Chat saved to history!', icon: 'cloud_done' });
  } catch (e) {
    console.error('Failed to save chat:', e);
    $q.notify({ type: 'negative', message: 'Failed to save chat', icon: 'error' });
  } finally {
    compacting.value = false;
    savingStep.value = '';
  }
};

// Fetch all saved chat sessions
const fetchChatSessions = async () => {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  loadingHistory.value = true;
  try {
    const q = query(collection(firestore, 'users', uid, 'aiChats'), orderBy('savedAt', 'desc'));
    const snap = await getDocs(q);
    chatSessions.value = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.error('Failed to fetch chat sessions:', e);
  } finally {
    loadingHistory.value = false;
  }
};

// Load a previous session into the CopilotKit chat + restore its legacy summary banner (if any)
const loadSession = (session) => {
  copilotMount.value?.loadHistory((session.messages || []).map(m => ({ ...m })));
  currentSessionSummary.value = session.summary || null;
  currentSessionId.value = session.id;
  showHistoryDrawer.value = false;
  $q.notify({ type: 'positive', message: 'Session loaded — you can continue the conversation', icon: 'history' });
};

// Delete a saved session
const deleteSession = async (session) => {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await deleteDoc(doc(firestore, 'users', uid, 'aiChats', session.id));
    chatSessions.value = chatSessions.value.filter(s => s.id !== session.id);
    $q.notify({ type: 'positive', message: 'Session deleted', icon: 'delete' });
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to delete session' });
  }
};

const formatSessionDate = (iso) => {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

// Save the current conversation, then start a fresh one
const resetChat = async () => {
  await saveCurrentSession();
  copilotMount.value?.loadHistory([]);
  currentSessionSummary.value = null;
  currentSessionId.value = null;
};

// API Key Management
const saveApiKey = async () => {
  await authStore.saveAISettings({
    apiKey: apiKeyInput.value,
    model: selectedModel.value,
    location: locationInput.value
  });
  hasApiKey.value = !!apiKeyInput.value;
  showApiKeyDialog.value = false;

  const modelName = availableModels.value.find(m => m.value === selectedModel.value)?.label || 'Selected model';

  $q.notify({
    type: 'positive',
    message: 'Settings saved successfully!',
    caption: `Using ${modelName}`,
    icon: 'check_circle'
  });

  // Fetch available models and weather after saving
  fetchAvailableModels();
  fetchWeatherData();
};

const resetToDefaults = () => {
  apiKeyInput.value = '';
  selectedModel.value = 'gemini-flash-latest';
  locationInput.value = defaultLocation;

  $q.notify({
    type: 'info',
    message: 'Settings reset to defaults',
    icon: 'refresh'
  });
};


// Load on mount
onMounted(async () => {
  const [credentials, aiSettings] = await Promise.all([
    authStore.loadCredentials(),
    authStore.loadAISettings()
  ]);

  if (!credentials || !deviceId.value) {
    $q.notify({
      type: 'negative',
      message: 'Missing device or authentication data',
      icon: 'error'
    });
    router.push('/');
    return;
  }
  patToken.value = credentials.patToken;
  country.value = credentials.country;

  if (aiSettings) {
    if (aiSettings.apiKey) apiKeyInput.value = aiSettings.apiKey;
    if (aiSettings.model) selectedModel.value = aiSettings.model;
    if (aiSettings.location) locationInput.value = aiSettings.location;
    hasApiKey.value = !!aiSettings.apiKey;
  }

  // Opened from Settings → AI.
  if (route.query.settings) showApiKeyDialog.value = true;

  // Load device data, weather, bill history and chat sessions in parallel
  await Promise.all([fetchDeviceData(), fetchWeatherData(), fetchBillHistory(), fetchChatSessions(), fetchKnowledgeDocs()]);

  // Fetch available models if we have an API key
  if (apiKeyInput.value) {
    await fetchAvailableModels();
  }
});

onUnmounted(async () => {
  await saveCurrentSession();
});
</script>

<style scoped>
/* The page fills the window so the chat can use all the height. */
.ai-page {
  display: flex;
  flex-direction: column;
}
.ai-shell {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  padding-bottom: 20px;
}
.ai-shell :deep(.page-header) {
  margin-bottom: 16px;
}
.ai-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  gap: 16px;
  grid-template-columns: 1fr;
  grid-template-rows: auto minmax(0, 1fr);
}
@media (min-width: 1024px) {
  .ai-grid {
    grid-template-columns: 300px minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    gap: 20px;
  }
}

/* ---- Context rail ---- */
.ai-context {
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.ai-context-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px 16px;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: 13px;
  color: var(--app-muted);
  text-align: left;
  cursor: pointer;
}
.ai-context-toggle > .q-icon:first-child {
  color: var(--tone-ai);
}
.ai-context-toggle-text {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ai-context-toggle-text b {
  color: var(--app-ink);
}
.ai-context-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 20px;
  overflow-y: auto;
}
@media (max-width: 1023px) {
  .ai-context-body {
    display: none;
    padding-top: 4px;
    max-height: 50vh;
  }
  .ai-context--open .ai-context-body {
    display: flex;
  }
}
.ai-period {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  font-size: 15px;
  font-weight: 650;
  color: var(--app-ink);
}
.ai-period .q-icon {
  color: var(--app-muted);
}
.ai-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px 10px;
}
@media (min-width: 1024px) {
  .ai-stats {
    grid-template-columns: 1fr;
  }
}
.ai-stat {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.ai-stat-label {
  font-size: 12px;
  color: var(--app-muted);
}
.ai-weather {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: var(--radius-lg);
  background: var(--app-surface-2);
  border: 1px solid var(--app-border);
  font-size: 13px;
}
.ai-weather-text {
  min-width: 0;
}
.ai-weather-main {
  font-weight: 650;
  color: var(--app-ink);
}
.ai-weather-sub {
  font-size: 12px;
  color: var(--app-muted);
  text-transform: capitalize;
}
.ai-summary {
  padding: 12px 14px;
  border-radius: var(--radius-lg);
  background: var(--tone-ai-bg);
}
.ai-summary-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 650;
  color: var(--tone-ai);
  margin-bottom: 4px;
}
.ai-summary-text {
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--app-ink);
  max-height: 160px;
  overflow-y: auto;
}

/* ---- Chat ---- */
.ai-chat {
  display: flex;
  flex-direction: column;
  min-height: 420px;
  overflow: hidden;
  padding: 0;
}
@media (min-width: 1024px) {
  .ai-chat {
    min-height: 0;
  }
}
/* Phones: the page is the window minus the top bar and the tab dock; the
   chat takes what is left (a fixed 420px pushed the input under the dock). */
@media (max-width: 599px) {
  .ai-shell {
    padding-bottom: 8px;
  }
  .ai-head {
    flex-wrap: nowrap;
    align-items: center;
    margin-bottom: 10px !important;
  }
  .ai-head :deep(.page-title) {
    font-size: 20px;
  }
  .ai-head :deep(.page-actions) {
    flex-wrap: nowrap;
  }
  .ai-grid {
    gap: 10px;
  }
  .ai-chat {
    min-height: 220px;
  }
  .ai-context-body {
    max-height: 32vh;
  }
}
.ai-chat :deep(.empty) {
  margin: auto;
}
.ai-waiting {
  margin: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  font-size: 13.5px;
}
.ai-copilot {
  flex: 1;
  min-height: 0;
}
/* CopilotKit theme from our tokens (light + dark). */
.ai-copilot {
  --copilot-kit-primary-color: var(--app-accent);
  --copilot-kit-contrast-color: #ffffff;
  --copilot-kit-background-color: var(--app-surface);
  --copilot-kit-input-background-color: var(--app-surface-2);
  --copilot-kit-secondary-color: var(--app-surface-2);
  --copilot-kit-secondary-contrast-color: var(--app-ink);
  --copilot-kit-separator-color: var(--app-border);
  --copilot-kit-muted-color: var(--app-muted);
  font-family: inherit;
}

/* ---- History drawer ---- */
.history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 64px;
  padding: 0 14px 0 20px;
  border-bottom: 1px solid var(--app-border);
}
.history-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 650;
  color: var(--app-ink);
}
.history-title .q-icon {
  color: var(--tone-ai);
}
.history-body {
  padding: 14px;
}
.history-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.history-card {
  padding: 14px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--app-border);
  background: var(--app-surface-2);
}
.history-card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}
.history-date {
  font-size: 13px;
  font-weight: 650;
  color: var(--app-ink);
}
.history-period {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--app-muted);
}
.history-preview {
  margin-top: 8px;
  font-size: 13px;
  color: var(--app-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.history-summary {
  margin-top: 6px;
  font-size: 12px;
  color: var(--app-muted);
}

/* ---- Settings dialog ---- */
.settings-tabs {
  color: var(--app-muted);
  border-bottom: 1px solid var(--app-border);
  margin: 0 22px;
}
.settings-panels {
  background: transparent;
}
.settings-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 14px !important;
}
.settings-intro {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--app-muted);
}
.settings-note {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  font-size: 13px;
  color: var(--app-ink);
}
.settings-note--info {
  background: var(--tone-temp-bg);
}
.settings-note--info .q-icon {
  color: var(--tone-temp);
}
.settings-note--ok {
  background: var(--tone-positive-bg);
}
.settings-note--ok .q-icon {
  color: var(--tone-positive);
}
.doc-list {
  border: 1px solid var(--app-border);
  border-radius: var(--radius-lg);
  padding: 4px;
}

/* ---- Saving dialog ---- */
.saving-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 8px 0 6px;
  text-align: center;
}
.saving-step {
  font-weight: 650;
  color: var(--app-ink);
}
</style>
