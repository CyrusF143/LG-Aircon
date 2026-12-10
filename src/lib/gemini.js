// Google Gemini helpers for AI settings.

export const DEFAULT_MODELS = [
  { value: 'gemini-flash-latest', label: 'Gemini Flash (recommended)', description: 'Fastest, good for daily use' },
  { value: 'gemini-pro-latest', label: 'Gemini Pro', description: 'Best quality, slower' },
]
export const DEFAULT_MODEL = DEFAULT_MODELS[0].value
export const DEFAULT_LOCATION = 'Tarlac City, Tarlac'

/** Models this key can use for chat (generateContent): [{ value, label, description }]. */
export async function listModels(apiKey) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
    headers: { 'X-goog-api-key': apiKey },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.error?.message || `Gemini answered HTTP ${res.status}`)
    err.kind = res.status === 400 || res.status === 403 ? 'auth' : 'server'
    throw err
  }
  return (data.models || [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => ({
      value: m.name.split('/').pop(),
      label: m.displayName || m.name.split('/').pop(),
      description: m.description || '',
    }))
}
