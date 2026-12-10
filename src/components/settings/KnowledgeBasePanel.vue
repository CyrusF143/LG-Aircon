<script setup>
import { ref } from 'vue'
import { ExternalLink, FileImage, FileText, FileType2, Library, Trash2, Upload } from 'lucide-vue-next'
import { useAiSettings } from 'src/composables/useAiSettings'
import { useKnowledgeDocs } from 'src/composables/useKnowledgeDocs'
import { toast } from 'src/composables/useToast'
import { fmtFileSize } from 'src/lib/extractText'
import { fmtDate } from 'src/lib/format'
import { Badge, Button, Dialog, EmptyState, ErrorState, IconButton, Panel, Skeleton } from 'src/components/ui'

/** Reference documents (manuals, bills, rate sheets) the AI can search. */
const { settings, hasKey } = useAiSettings()
const { docs, loaded, error, reload, upload, openUrl, remove } = useKnowledgeDocs()

const ICONS = { pdf: FileText, docx: FileType2, image: FileImage, other: FileText }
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
    if (warnings.length) toast.warning(`${file.name} uploaded with problems`, warnings.join(' '))
    else toast.success('Document added', file.name)
  } catch (err) {
    toast.error(`Couldn't upload ${file.name}`, err.message)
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
    toast.error(`Couldn't open ${item.fileName}`, err.message)
  } finally {
    opening.value = null
  }
}

const pending = ref(null) // document to delete
const deleting = ref(false)
async function confirmDelete() {
  deleting.value = true
  try {
    await remove(pending.value)
    toast.success('Document deleted', pending.value.fileName)
    pending.value = null
  } catch (err) {
    toast.error(`Couldn't delete`, err.message)
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <Panel title="Knowledge base" description="Manuals, rate sheets or bills the AI can look up when it answers. PDF and Word files are searchable.">
    <template #actions>
      <Button size="sm" :loading="!!step" :disabled="!!step" @click="fileInput.click()"><Upload />Upload</Button>
      <input ref="fileInput" type="file" accept=".pdf,.doc,.docx,image/*" class="sr-only" tabindex="-1" aria-hidden="true" @change="onFile" />
    </template>

    <p v-if="step" class="mb-4 rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900 ring-1 ring-inset ring-sky-100" aria-live="polite">{{ step }}</p>
    <p v-else-if="loaded && !hasKey" class="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-inset ring-amber-100">
      Save a Gemini API key first: without it, uploads are stored but the AI can't search them.
    </p>

    <ErrorState v-if="error && !loaded" inline title="Couldn't load your documents" :message="error.message" @retry="reload" />
    <div v-else-if="!loaded" class="space-y-2" aria-busy="true">
      <Skeleton v-for="i in 3" :key="i" class="h-14 w-full rounded-2xl" />
    </div>
    <EmptyState v-else-if="!docs.length" :icon="Library" title="No documents yet" description="Add your aircon's manual or your electricity rates so the AI can use them." class="py-6" />

    <ul v-else class="divide-y divide-slate-100">
      <li v-for="d in docs" :key="d.id" class="flex items-center gap-3 py-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          <component :is="ICONS[d.kind] || FileText" class="size-5" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium text-ink" :title="d.fileName">{{ d.fileName }}</p>
          <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
            <span>{{ KIND_LABELS[d.kind] || 'File' }}</span><span aria-hidden="true">·</span>
            <span>{{ fmtFileSize(d.sizeBytes) }}</span><span aria-hidden="true">·</span>
            <span>{{ fmtDate(d.uploadedAt) }}</span>
          </p>
        </div>
        <Badge v-if="d.chunks?.length" variant="success" class="hidden sm:inline-flex">Searchable</Badge>
        <Badge v-else variant="neutral" class="hidden sm:inline-flex">Stored only</Badge>
        <IconButton :label="`Open ${d.fileName}`" size="icon-sm" :loading="opening === d.id" @click="view(d)"><ExternalLink /></IconButton>
        <IconButton :label="`Delete ${d.fileName}`" size="icon-sm" class="hover:text-red-600" @click="pending = d"><Trash2 /></IconButton>
      </li>
    </ul>

    <Dialog
      :open="!!pending"
      title="Delete document?"
      :description="pending ? `${pending.fileName} will be removed from the knowledge base and storage. This can't be undone.` : ''"
      @update:open="(v) => !v && !deleting && (pending = null)"
    >
      <template #footer>
        <Button variant="outline" :disabled="deleting" @click="pending = null">Cancel</Button>
        <Button variant="destructive" :loading="deleting" @click="confirmDelete"><Trash2 />Delete</Button>
      </template>
    </Dialog>
  </Panel>
</template>
