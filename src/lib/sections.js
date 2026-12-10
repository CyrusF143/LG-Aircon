import { AirVent, LayoutDashboard, ReceiptText, Sparkles, Zap } from 'lucide-vue-next'

/**
 * Main app sections: one list drives the desktop drawer, the phone tab bar
 * and the More sheet. See docs/ui-redesign-plan.md §5.
 *
 * `tab`: shown in the phone bottom tab bar (with `short` as its label);
 * sections without it are listed in the More sheet instead.
 */
export const SECTIONS = [
  { key: 'dashboard', to: '/', label: 'Dashboard', short: 'Home', hint: 'Live status & today', icon: LayoutDashboard, tab: true },
  { key: 'energy', to: '/energy', label: 'Energy', short: 'Energy', hint: 'Hourly, daily & monthly usage', icon: Zap, tab: true },
  { key: 'billing', to: '/billing', label: 'Billing', short: 'Billing', hint: 'Bills & AC cost share', icon: ReceiptText, tab: true },
  { key: 'insights', to: '/insights', label: 'AI Insights', short: 'AI', hint: 'Ask about your usage', icon: Sparkles, tab: true },
  { key: 'device', to: '/device', label: 'Device', short: 'Device', hint: 'Device info & connection', icon: AirVent, tab: false },
]

export const TAB_SECTIONS = SECTIONS.filter((s) => s.tab)
export const MORE_SECTIONS = SECTIONS.filter((s) => !s.tab)

export const sectionByKey = (key) => SECTIONS.find((s) => s.key === key)
