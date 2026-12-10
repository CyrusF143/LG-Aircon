import { ref } from 'vue'
import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query } from 'firebase/firestore'
import { auth, firestore } from 'src/boot/firebase'
import { chunkText, embedTexts } from 'src/copilot/embeddingUtils.js'
import { classifyFile, extractText } from 'src/lib/extractText'
// Same server as the AI Insights page.

// The user's reference documents for the AI (Firestore users/{uid}/knowledgeDocs,
// files in storage via our server). Shared by Settings → AI and AI Insights.
const KNOWLEDGE_API = process.env.KNOWLEDGE_API_URL || 'http://localhost:4000/api/knowledge'

const docs = ref([])
const loaded = ref(false)
const loading = ref(false)
const error = ref(null)
let forUid = null // whose documents are loaded

async function uid() {
  await auth.authStateReady()
  const id = auth.currentUser?.uid
  if (!id) throw new Error('Please sign in again')
  return id
}

async function load() {
  loading.value = true
  try {
    forUid = await uid()
    const snap = await getDocs(query(collection(firestore, 'users', forUid, 'knowledgeDocs'), orderBy('uploadedAt', 'desc')))
    docs.value = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    loaded.value = true
    error.value = null
  } catch (err) {
    error.value = err
  } finally {
    loading.value = false
  }
}

async function serverJson(res, fallback) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || fallback)
  return data
}

/**
 * Upload one file: extract text (PDF/DOCX), embed it for retrieval, store the
 * file, then save the record. Text or embedding failures still store the file;
 * they come back as `warnings`. `onStep` reports progress text.
 */
async function upload(file, apiKey, onStep = () => {}) {
  const id = await uid()
  const kind = classifyFile(file)
  const warnings = []

  onStep('Reading the file…')
  let text = null
  try {
    text = await extractText(file, kind)
  } catch (err) {
    warnings.push(`Couldn't read its text (${err.message}). The file is stored, but the AI can't search it.`)
  }

  let chunks = []
  if (text) {
    onStep('Indexing for AI search…')
    try {
      const parts = chunkText(text)
      const embeddings = await embedTexts(parts, apiKey, 'RETRIEVAL_DOCUMENT')
      chunks = parts.map((t, index) => ({ index, text: t, embedding: embeddings[index] }))
    } catch (err) {
      warnings.push(`Couldn't index it for AI search (${err.message}). The file is stored.`)
    }
  }

  onStep('Uploading…')
  const form = new FormData()
  form.append('file', file)
  form.append('uid', id)
  const { path } = await serverJson(await fetch(`${KNOWLEDGE_API}/upload`, { method: 'POST', body: form }), 'Upload failed')

  onStep('Saving…')
  await addDoc(collection(firestore, 'users', id, 'knowledgeDocs'), {
    fileName: file.name,
    mimeType: file.type,
    kind,
    storagePath: path,
    chunks,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  })
  await load()
  return { warnings }
}

/** A short-lived link to open the stored file. */
async function openUrl(item) {
  const res = await fetch(`${KNOWLEDGE_API}/signed-url`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: item.storagePath }),
  })
  return (await serverJson(res, "Couldn't open the file")).url
}

async function remove(item) {
  const id = await uid()
  await fetch(`${KNOWLEDGE_API}/file`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: item.storagePath }),
  })
  await deleteDoc(doc(firestore, 'users', id, 'knowledgeDocs', item.id))
  docs.value = docs.value.filter((d) => d.id !== item.id)
}

export function clearKnowledgeDocs() {
  docs.value = []
  loaded.value = false
  forUid = null
}

export function useKnowledgeDocs() {
  if (loaded.value && auth.currentUser && auth.currentUser.uid !== forUid) clearKnowledgeDocs()
  if (!loaded.value && !loading.value) load()
  return { docs, loaded, loading, error, reload: load, upload, openUrl, remove }
}
