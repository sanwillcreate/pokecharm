import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// Dev server port is fixed because src-tauri/tauri.conf.json points at it.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: 'public',
  server: { port: 1421, strictPort: true, host: 'localhost' },
  clearScreen: false,
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        companion: fileURLToPath(new URL('companion.html', import.meta.url)),
      },
    },
  },
})
