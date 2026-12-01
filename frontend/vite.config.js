import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000'
  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: true },
        '/health': { target: apiTarget, changeOrigin: true },
      },
    },
    build: { rollupOptions: { output: { manualChunks(id) {
      if (!id.includes('node_modules')) return
      if (id.includes('/node_modules/three/')) return 'three-core'
      if (id.includes('/node_modules/@react-three/fiber/')) return 'react-three-fiber'
      if (id.includes('/node_modules/@react-three/drei/')) return 'three-drei'
      if (id.includes('/d3-')) return 'chart-math'
      if (id.includes('/recharts/')) return 'charts'
      if (id.includes('/framer-motion/')) return 'motion'
    } } } },
  }
})
