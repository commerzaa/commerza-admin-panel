import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// '^/admin/' is a regex so that page URLs (/AdminPanel/..., /aminlogin) are not proxied to the API.
// KYC photo URLs are software_url + '/KYC_Images/<file>' (live: the member site). Locally software_url is '', so the browser asks this
// server for /KYC_Images/*; the API serves those files (saved by the member app) under /uploads/KYC_Images/.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.API_TARGET || process.env.API_TARGET || 'http://localhost:3001'
  const proxy = {
    '^/admin/': { target, changeOrigin: true },
    '^/KYC_Images/': { target, changeOrigin: true, rewrite: (p: string) => '/uploads' + p },
    '^/uploads/': { target, changeOrigin: true },
    // Live updates (WebSocket, src/lib/live.ts)
    '^/ws$': { target, changeOrigin: true, ws: true },
  }

  return {
    plugins: [react()],
    server: { port: 3002, proxy },
    preview: { port: 3002, proxy },
  }
})
