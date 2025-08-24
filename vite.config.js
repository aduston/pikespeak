import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        debug: 'debug.html'
      }
    }
  },
  server: {
    port: 3000
  }
})
