import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Icons from 'unplugin-icons/vite'
import path from 'node:path'

export default defineConfig({
  plugins: [vue(), Icons({ compiler: 'vue3' })],
  resolve: {
    alias: {
      './store.backend.js': './web/store.backend.js',
      './lib/rag.js': './lib/web/rag.ts',
      './rag.js': './web/rag.ts'
    }
  },
  define: {
    'import.meta.env.VITE_ENGINE': JSON.stringify('local')
  },
  build: {
    outDir: 'dist-web',
    chunkSizeWarningLimit: 1400
  }
})
