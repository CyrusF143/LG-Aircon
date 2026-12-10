import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const src = fileURLToPath(new URL('./src', import.meta.url))

// Server URLs baked in at build time. Environment variables with the same
// names override them (e.g. on the host that builds the site).
function serverUrls(dev) {
  const server = dev ? 'http://localhost:4000' : 'https://lg-aircon.onrender.com'
  return {
    COPILOTKIT_RUNTIME_URL: process.env.COPILOTKIT_RUNTIME_URL || `${server}/api/copilotkit`,
    KNOWLEDGE_API_URL: process.env.KNOWLEDGE_API_URL || `${server}/api/knowledge`,
    AC_ENERGY_SERVER_URL: process.env.AC_ENERGY_SERVER_URL || server,
  }
}

export default defineConfig(({ command }) => ({
  plugins: [vue(), react({ include: /\.[jt]sx$/ }), tailwindcss()],
  resolve: {
    // Import roots kept from the Quasar layout: `src/…`, `pages/…`, `layouts/…`.
    alias: [
      { find: /^src\//, replacement: `${src}/` },
      { find: /^pages\//, replacement: `${src}/pages/` },
      { find: /^layouts\//, replacement: `${src}/layouts/` },
    ],
  },
  define: {
    __APP_CONFIG__: JSON.stringify(serverUrls(command === 'serve')),
  },
  // All interfaces, like the Quasar dev server (lets a phone on the LAN connect).
  server: { port: 9000, open: true, host: true },
  // Relative asset URLs: with hash routing the site works from any folder.
  base: './',
  // Same output folder as the Quasar build, so existing deploy settings work.
  build: {
    outDir: 'dist/spa',
    emptyOutDir: true,
    target: ['es2022', 'firefox115', 'chrome115', 'safari14'],
    // CopilotKit's markdown brings Mermaid (~3.3 MB) and Shiki; they load only
    // when a chat needs them, so their large lazy chunks don't need a warning.
    chunkSizeWarningLimit: 3500,
    rollupOptions: {
      output: {
        // Long-lived vendor chunks: they change less often than the app.
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (/node_modules[\\/](@firebase|firebase)[\\/]/.test(id)) return 'firebase'
          if (/node_modules[\\/](@vue|vue|vue-router|pinia)[\\/]/.test(id)) return 'vue'
        },
      },
    },
  },
}))
