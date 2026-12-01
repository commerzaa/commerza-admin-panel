import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// '^/admin/' is a regex so that page URLs (/AdminPanel/..., /aminlogin) are not proxied to the API.
const proxy = { '^/admin/': { target: process.env.API_TARGET ?? 'http://localhost:3001', changeOrigin: true } }

export default defineConfig({
  plugins: [react()],
  server: { port: 3002, proxy },
  preview: { port: 3002, proxy },
})
