import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const port = Number(env.PORT) || 3000
  const isElectron = Boolean(process.env.ELECTRON_BUILD || process.env.ELECTRON_APP_MODE)

  return {
    base: isElectron ? './' : '/',
    plugins: [
      react(),
      tailwindcss()
    ],
    server: {
      port,
      proxy: {
        '/api': {
          target: env.VITE_BACKEND_URL || 'http://localhost:5000',
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('error', (_err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(503, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                  error: 'Backend server is not running on port 5000. Start it in backend/ directory using "npm start".'
                }));
              }
            });
          }
        },
        '/socket.io': {
          target: env.VITE_BACKEND_URL || 'http://localhost:5000',
          ws: true,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('error', () => {
              // Gracefully suppress ws connection spam while backend server is starting
            });
          }
        },
        '/uploads': {
          target: env.VITE_BACKEND_URL || 'http://localhost:5000',
          changeOrigin: true,
        }
      }
    }
  }
})
