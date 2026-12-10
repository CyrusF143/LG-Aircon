// Browser downloads: a Blob / data URL to a file, and a DOM node to a PNG.

export function downloadUrl(url, filename) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export function downloadText(text, filename, type = 'text/plain') {
  // BOM so Excel reads ₱ correctly.
  const url = URL.createObjectURL(new Blob(['\ufeff', text], { type }))
  downloadUrl(url, filename)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Render an element to a 2× PNG and download it. html2canvas loads on first use.
 * The element must be styled inline: the page's stylesheets are removed from
 * the copy html2canvas renders, because it can't parse Tailwind v4's oklch()
 * colours. Use system fonts: html2canvas drops spaces with the Inter
 * variable font.
 */
export async function downloadElementPng(el, filename) {
  const { default: html2canvas } = await import('html2canvas')
  const canvas = await html2canvas(el, {
    scale: 2,
    useCORS: true,
    backgroundColor: null,
    logging: false,
    onclone: (doc) => doc.querySelectorAll('style, link[rel="stylesheet"]').forEach((n) => n.remove()),
  })
  downloadUrl(canvas.toDataURL('image/png'), filename)
}

/** "2026/11/01 – 2026/11/30" → "2026-11-01_to_2026-11-30" (safe file name part). */
export const rangeFileName = (range) =>
  (range || 'bill').replace(/\//g, '-').replace(/\s*[–-]\s*(?=\d{4})/, '_to_').replace(/[^\w.-]+/g, '')

