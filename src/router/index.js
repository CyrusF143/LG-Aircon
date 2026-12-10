import { createRouter, createWebHashHistory } from 'vue-router'
import routes from './routes'
import { accessGuard } from './guards'

// Hash URLs (#/energy) until the frontend host has a rewrite rule for history
// mode (plan §10, decision 6): then switch to createWebHistory().
const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ left: 0, top: 0 }),
})

// Sign-in, LG credentials and device selection (see ./guards.js).
router.beforeEach(accessGuard)

export default router
