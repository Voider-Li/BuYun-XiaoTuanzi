import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Icons from 'unplugin-icons/vite'

export default defineConfig({
  plugins: [vue(), Icons({ compiler: 'vue3' })],
  define: {
    'import.meta.env.VITE_ENGINE': JSON.stringify('server')
  },
  resolve: {
    alias: {
      './store.backend.js': './web/store.backend.js',
      './lib/rag.js': './lib/web/rag.ts',
      './rag.js': './web/rag.ts'
    }
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:5178', changeOrigin: true }
    }
  },
  build: { outDir: 'dist', chunkSizeWarningLimit: 1400 }
})
