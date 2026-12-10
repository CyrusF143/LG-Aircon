// Text from uploaded reference documents, for the AI knowledge base.
// pdf.js and mammoth are large, so they load only when a file is uploaded.

export const MAX_EXTRACT_CHARS = 20000

/** 'pdf' | 'docx' | 'image' | 'other' */
export function classifyFile(file) {
  const name = file.name.toLowerCase()
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf'
  if (name.endsWith('.docx') || name.endsWith('.doc')) return 'docx'
  if (file.type.startsWith('image/')) return 'image'
  return 'other'
}

/** Plain text of a PDF or DOCX (first 20,000 characters); null for other kinds. */
export async function extractText(file, kind = classifyFile(file)) {
  if (kind === 'pdf') {
    const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    let text = ''
    for (let i = 1; i <= pdf.numPages && text.length < MAX_EXTRACT_CHARS; i++) {
      const content = await (await pdf.getPage(i)).getTextContent()
      text += content.items.map((item) => item.str).join(' ') + '\n'
    }
    return text.slice(0, MAX_EXTRACT_CHARS)
  }
  if (kind === 'docx') {
    const { default: mammoth } = await import('mammoth')
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
    return result.value.slice(0, MAX_EXTRACT_CHARS)
  }
  return null
}

/** 1536 → "1.5 KB". */
export function fmtFileSize(bytes) {
  if (!bytes) return '0 KB'
  const kb = bytes / 1024
  return kb < 1024 ? `${kb.toFixed(1)} KB` : `${(kb / 1024).toFixed(1)} MB`
}
