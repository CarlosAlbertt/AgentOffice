/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const backend = process.env.AGENT_OFFICE_BACKEND ?? 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  // Same-origin /api in dev and preview, exactly like nginx does in production: no CORS in the browser.
  server: { proxy: { '/api': { target: backend, changeOrigin: true } } },
  preview: { proxy: { '/api': { target: backend, changeOrigin: true } } },
  build: {
    // three.js alone is ~760 kB minified (190 kB gzip); it is split out and cached, so this is expected.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // three.js is big and changes rarely: give it its own long-cached chunk.
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
