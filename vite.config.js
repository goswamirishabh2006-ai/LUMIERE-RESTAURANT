import net from 'node:net'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function waitForPort(port, timeoutMs = 5000) {
  const startedAt = Date.now()
  return new Promise((resolve) => {
    const attempt = () => {
      const socket = net.connect({ host: 'localhost', port })
      socket.once('connect', () => {
        socket.destroy()
        resolve(true)
      })
      socket.once('error', () => {
        socket.destroy()
        if (Date.now() - startedAt >= timeoutMs) {
          resolve(false)
          return
        }
        setTimeout(attempt, 150)
      })
    }
    attempt()
  })
}

export default defineConfig(async ({ command }) => {
  if (command === 'serve' && process.env.npm_lifecycle_event === 'dev') {
    await waitForPort(5000)
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
  }
})
