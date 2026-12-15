import { loadEnv } from 'vite'
import { api } from './server/api.ts'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'reading-api',
      configureServer(server) {
        server.middlewares.use(api(loadEnv(server.config.mode, '..', '')))
      },
      configurePreviewServer(server) {
        server.middlewares.use(api(loadEnv(server.config.mode, '..', '')))
      },
    },
  ],
  server: {
    fs: {
      allow: ['.', '../sample-content'],
      deny: ['.env', '.env.*', '**/.git/**', '**/.reading/**', '**/*.pem'],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
