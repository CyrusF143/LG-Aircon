/**
 * Main app sections: one list drives the nav drawer, the phone tab bar and
 * the More sheet. `tab`: shown in the phone tab bar (with `short` as its
 * label); the others are listed in the More sheet.
 */
export const SECTIONS = [
  { key: 'dashboard', to: '/', label: 'Dashboard', short: 'Home', hint: 'Live status & today', icon: 'space_dashboard', tab: true },
  { key: 'energy', to: '/energy', label: 'Energy', short: 'Energy', hint: 'Hourly, daily & monthly usage', icon: 'bolt', tab: true },
  { key: 'billing', to: '/billing', label: 'Billing', short: 'Billing', hint: 'Bills & AC cost share', icon: 'receipt_long', tab: true },
  { key: 'insights', to: '/insights', label: 'AI Insights', short: 'AI', hint: 'Ask about your usage', icon: 'auto_awesome', tab: true, ai: true },
  { key: 'device', to: '/device', label: 'Device', short: 'Device', hint: 'Device info & connection', icon: 'mode_fan', tab: false }
]

export const TAB_SECTIONS = SECTIONS.filter((s) => s.tab)
export const MORE_SECTIONS = SECTIONS.filter((s) => !s.tab)
