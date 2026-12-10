import { ref } from 'vue'

// Rendered by <Toaster /> in App.vue.
const toasts = ref([])
let nextId = 1

/**
 * Show a short message: toast({ title, description?, tone?: 'info'|'success'|'warning'|'error', duration? }).
 * Also callable as toast.success('Saved'), toast.error('Failed', 'details').
 */
export function toast(options) {
  const t = { id: nextId++, tone: 'info', duration: 4000, open: true, ...options }
  toasts.value.push(t)
  return t.id
}
toast.success = (title, description) => toast({ title, description, tone: 'success' })
toast.error = (title, description) => toast({ title, description, tone: 'error', duration: 7000 })
toast.warning = (title, description) => toast({ title, description, tone: 'warning' })
toast.info = (title, description) => toast({ title, description, tone: 'info' })

export function dismissToast(id) {
  toasts.value = toasts.value.filter((t) => t.id !== id)
}

export function useToasts() {
  return { toasts, dismiss: dismissToast }
}
