<template>
  <AppPanel
    title="Knowledge base"
    caption="Manuals, rate sheets or bills the AI can look up when it answers. PDF and Word files are searchable."
    icon="menu_book"
    tone="ai"
  >
    <template #actions>
      <q-btn unelevated no-caps color="primary" icon="upload" label="Upload" :loading="!!step" :disable="!!step" @click="fileInput.click()" />
      <input
        ref="fileInput"
        type="file"
        accept=".pdf,.doc,.docx,image/*"
        class="kb-file"
        tabindex="-1"
        aria-hidden="true"
        @change="onFile"
      />
    </template>

    <div v-if="step" class="kb-note kb-note--info" aria-live="polite">
      <q-spinner size="16px" />{{ step }}
    </div>
    <div v-else-if="loaded && aiLoaded && !hasKey" class="kb-note kb-note--warning">
      <q-icon name="info" size="18px" />
      Save a Gemini API key first: without it, uploads are stored but the AI can't search them.
    </div>

    <EmptyState
      v-if="error && !loaded"
      compact
      icon="error"
      tone="negative"
      title="Couldn't load your documents"
      :text="error.message"
    >
      <q-btn flat no-caps color="primary" icon="refresh" label="Try again" @click="reload" />
    </EmptyState>
    <div v-else-if="!loaded" class="column q-gutter-sm" aria-busy="true">
      <q-skeleton v-for="i in 3" :key="i" type="rect" height="56px" class="kb-skel" />
    </div>
    <EmptyState
      v-else-if="!docs.length"
      compact
      icon="library_books"
      tone="ai"
      title="No documents yet"
      text="Add your aircon's manual or your electricity rates so the AI can use them."
    />

    <ul v-else class="kb-list">
      <li v-for="d in docs" :key="d.id" class="kb-item">
        <span class="kb-icon" aria-hidden="true"><q-icon :name="ICONS[d.kind] || 'description'" size="20px" /></span>
        <div class="kb-text">
          <div class="kb-name" :title="d.fileName">{{ d.fileName }}</div>
          <div class="kb-meta">
            {{ KIND_LABELS[d.kind] || 'File' }} · {{ fmtFileSize(d.sizeBytes) }} · {{ fmtDate(d.uploadedAt) }}
          </div>
        </div>
        <StatusPill
          class="gt-xs"
          :label="d.chunks?.length ? 'Searchable' : 'Stored only'"
          :tone="d.chunks?.length ? 'positive' : 'neutral'"
        />
        <q-btn
          flat
          round
          dense
          icon="open_in_new"
          class="kb-action"
          :aria-label="`Open ${d.fileName}`"
          :loading="opening === d.id"
          @click="view(d)"
        >
          <q-tooltip>Open</q-tooltip>
        </q-btn>
        <q-btn flat round dense icon="delete" class="kb-action kb-action--delete" :aria-label="`Delete ${d.fileName}`" @click="pending = d">
          <q-tooltip>Delete</q-tooltip>
        </q-btn>
      </li>
    </ul>

    <q-dialog :model-value="!!pending" @update:model-value="(v) => !v && !deleting && (pending = null)">
      <DialogShell title="Delete document?" :subtitle="pending?.fileName" icon="delete" tone="negative" width="400px">
        <p class="kb-confirm">It will be removed from the knowledge base and storage. This can't be undone.</p>
        <template #actions>
          <q-space />
          <q-btn flat no-caps label="Cancel" class="text-muted" :disable="deleting" @click="pending = null" />
          <q-btn unelevated no-caps color="negative" icon="delete" label="Delete" :loading="deleting" @click="confirmDelete" />
        </template>
      </DialogShell>
    </q-dialog>
  </AppPanel>
</template>

<script setup>
import { ref } from 'vue'
import { useQuasar } from 'quasar'
import { useAiSettings } from 'src/composables/useAiSettings'
import { useKnowledgeDocs } from 'src/composables/useKnowledgeDocs'
import { fmtFileSize } from 'src/lib/extractText'
import { fmtDate } from 'src/lib/format'
import AppPanel from 'src/components/ui/AppPanel.vue'
import EmptyState from 'src/components/ui/EmptyState.vue'
import StatusPill from 'src/components/ui/StatusPill.vue'
import DialogShell from 'src/components/ui/DialogShell.vue'

/** Reference documents (manuals, bills, rate sheets) the AI can search. */
const $q = useQuasar()
const { settings, hasKey, loaded: aiLoaded } = useAiSettings()
const { docs, loaded, error, reload, upload, openUrl, remove } = useKnowledgeDocs()

const ICONS = { pdf: 'picture_as_pdf', docx: 'description', image: 'image', other: 'draft' }
const KIND_LABELS = { pdf: 'PDF', docx: 'Word', image: 'Image', other: 'File' }

const fileInput = ref(null)
const step = ref('') // progress text while uploading
async function onFile(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  step.value = 'Starting…'
  try {
    const { warnings } = await upload(file, settings.value?.apiKey, (s) => (step.value = s))
    if (warnings.length) $q.notify({ type: 'warning', message: `${file.name} uploaded with problems`, caption: warnings.join(' ') })
    else $q.notify({ type: 'positive', message: 'Document added', caption: file.name, icon: 'check_circle' })
  } catch (err) {
    $q.notify({ type: 'negative', message: `Couldn't upload ${file.name}`, caption: err.message })
  } finally {
    step.value = ''
  }
}

const opening = ref(null)
async function view(item) {
  // Open the tab first so pop-up blockers allow it, then point it at the file.
  const win = window.open('', '_blank')
  opening.value = item.id
  try {
    const url = await openUrl(item)
    if (win) win.location.href = url
    else window.open(url, '_blank', 'noopener')
  } catch (err) {
    win?.close()
    $q.notify({ type: 'negative', message: `Couldn't open ${item.fileName}`, caption: err.message })
  } finally {
    opening.value = null
  }
}

const pending = ref(null) // document to delete
const deleting = ref(false)
async function confirmDelete() {
  deleting.value = true
  try {
    const name = pending.value.fileName
    await remove(pending.value)
    $q.notify({ type: 'positive', message: 'Document deleted', caption: name, icon: 'check_circle' })
    pending.value = null
  } catch (err) {
    $q.notify({ type: 'negative', message: "Couldn't delete", caption: err.message })
  } finally {
    deleting.value = false
  }
}
</script>

<style scoped>
.kb-file {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
.kb-note {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  font-size: 13px;
  line-height: 1.45;
  color: var(--app-ink);
}
.kb-note--info {
  background: var(--tone-energy-bg);
}
.kb-note--warning {
  background: var(--tone-warning-bg);
}
.kb-note--warning .q-icon {
  color: var(--tone-warning);
}
.kb-skel {
  border-radius: var(--radius-lg);
}
.kb-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.kb-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--app-border);
}
.kb-item:last-child {
  border-bottom: 0;
}
.kb-icon {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--app-surface-3);
  color: var(--app-muted);
}
.kb-text {
  flex: 1;
  min-width: 0;
}
.kb-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--app-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kb-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--app-muted);
}
.kb-action {
  color: var(--app-muted);
}
.kb-action--delete:hover {
  color: var(--tone-negative);
}
.kb-confirm {
  margin: 0;
  font-size: 14px;
  color: var(--app-muted);
}
</style>
