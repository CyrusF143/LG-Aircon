// Route meta (see router/guards.js and layouts/ShellLayout.vue):
// - section:        highlights a section in the drawer / tab bar (sections.js)
// - title:          page title in the phone header
// - fill:           the page fills the viewport instead of scrolling (AppShell)
// - nav:            false hides the section navigation (device picker)
// - public:         no sign-in needed
// - requiresDevice: a device must be selected first
//
// Route names from the old app ('device-dashboard', 'bill-history',
// 'ai-insights') are kept so existing navigation by name still works.

const routes = [
  // Signed-in app, inside the new shell
  {
    path: '/',
    component: () => import('layouts/ShellLayout.vue'),
    children: [
      {
        path: '',
        name: 'device-dashboard',
        component: () => import('pages/DashboardPage.vue'),
        meta: { section: 'dashboard', title: 'Dashboard', requiresDevice: true }
      },
      {
        // ?view=hourly|daily|monthly &date= | &from=&to= (see EnergyPage)
        path: 'energy',
        name: 'energy',
        component: () => import('pages/EnergyPage.vue'),
        meta: { section: 'energy', title: 'Energy', requiresDevice: true }
      },
      {
        path: 'billing',
        name: 'bill-history',
        component: () => import('pages/BillingPage.vue'),
        meta: { section: 'billing', title: 'Billing' }
      },
      {
        path: 'insights',
        name: 'ai-insights',
        component: () => import('pages/InsightsPage.vue'),
        meta: { section: 'insights', title: 'AI Insights', fill: true, requiresDevice: true }
      },
      {
        path: 'device',
        name: 'device',
        component: () => import('pages/DevicePage.vue'),
        meta: { section: 'device', title: 'Device', requiresDevice: true }
      },
      {
        // Device picker: inside the shell, without section navigation.
        path: 'devices',
        name: 'devices',
        component: () => import('pages/DevicesPage.vue'),
        meta: { title: 'Choose device', nav: false }
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('pages/SettingsPage.vue'),
        meta: { section: 'settings', title: 'Settings' }
      }
    ]
  },

  // Sign in + first-time LG ThinQ setup (full screen, no shell)
  {
    path: '/login',
    name: 'sign-in',
    component: () => import('pages/LoginPage.vue'),
    meta: { public: true }
  },

  // Old URLs
  { path: '/signin', redirect: '/login' },
  { path: '/bill-history', redirect: '/billing' },
  { path: '/device/:deviceId/ai-insights', redirect: '/insights' },

  // Design-system preview (dev builds only): every UI primitive in both themes.
  ...(import.meta.env.DEV
    ? [
        {
          path: '/_ui',
          name: 'ui-preview',
          component: () => import('pages/UiPreviewPage.vue'),
          meta: { public: true }
        }
      ]
    : []),

  // Always leave this as last one
  {
    path: '/:catchAll(.*)*',
    component: () => import('pages/NotFoundPage.vue'),
    meta: { public: true }
  }
]

export default routes
