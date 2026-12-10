// Route meta (see router/guards.js and layouts/MainLayout.vue):
// - section:        highlights a section in the drawer / tab bar (config/sections.js)
// - title:          page title in the phone header
// - fill:           the page fills the viewport (AI Insights' chat)
// - nav:            false hides the section navigation (device picker)
// - public:         no sign-in needed
// - requiresDevice: a device must be selected first
//
// Route names from the old app ('device-dashboard', 'bill-history',
// 'ai-insights') are kept so navigation by name still works.

const routes = [
  {
    path: '/',
    component: () => import('layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        name: 'device-dashboard',
        component: () => import('pages/DashboardPage.vue'),
        meta: { section: 'dashboard', title: 'Dashboard', requiresDevice: true }
      },
      {
        // ?view=hourly|daily|monthly &date= | &from=&to=
        path: 'energy',
        name: 'energy',
        component: () => import('pages/EnergyPage.vue'),
        meta: { section: 'energy', title: 'Energy', requiresDevice: true }
      },
      {
        path: 'billing',
        name: 'bill-history',
        component: () => import('pages/BillHistoryPage.vue'),
        meta: { section: 'billing', title: 'Billing' }
      },
      {
        path: 'insights',
        name: 'ai-insights',
        component: () => import('pages/AIRecommendationsPage.vue'),
        meta: { section: 'insights', title: 'AI Insights', fill: true, requiresDevice: true }
      },
      {
        path: 'device',
        name: 'device',
        component: () => import('pages/DevicePage.vue'),
        meta: { section: 'device', title: 'Device', requiresDevice: true }
      },
      {
        path: 'devices',
        name: 'devices',
        component: () => import('pages/DeviceListPage.vue'),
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
    component: () => import('layouts/AuthLayout.vue'),
    children: [
      { path: '', name: 'sign-in', component: () => import('pages/SignInPage.vue'), meta: { public: true } }
    ]
  },

  // Old URLs
  { path: '/signin', redirect: '/login' },
  { path: '/bill-history', redirect: '/billing' },
  { path: '/device/:deviceId/ai-insights', redirect: '/insights' },

  // Always leave this as last one
  {
    path: '/:catchAll(.*)*',
    component: () => import('layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'not-found', component: () => import('pages/ErrorNotFound.vue'), meta: { public: true, nav: false, title: 'Not found' } }
    ]
  }
]

export default routes
