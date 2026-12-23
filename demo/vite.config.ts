import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { resolve } from 'path'

import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

// In dev, answer the demo's config.json (demo/public/config.json in a build) with config.dev.json,
// which also lists the development examples. Vite's server.proxy only forwards to servers, not files.
const demoDevConfig = (): Plugin => ({
  name: 'demo-dev-config',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = new URL(req.url ?? '', 'http://localhost').pathname
      if (path !== '/config.json') return next()
      res.setHeader('Content-Type', 'application/json')
      res.end(readFileSync(resolve(__dirname, 'config.dev.json')))
    })
  }
})

// https://vitejs.dev/config/
export default defineConfig({
  root: __dirname,
  base: './',
  plugins: [
    vue({}),
    tailwindcss(),
    demoDevConfig(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../src', import.meta.url))
    },
    extensions: ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json', '.vue']
  },
  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ['import', 'global-builtin']
      }
    }
  },
  build: {
    rollupOptions: {
      input: {
        standalone: resolve(__dirname, 'index.html'),
      }
    }
  }
})
