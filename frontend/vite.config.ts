import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const port = Number(env.PORT) || 3000
  const isElectron = Boolean(process.env.ELECTRON_BUILD || process.env.ELECTRON_APP_MODE)

  return {
    base: isElectron ? './' : '/',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null, // Dynamic registration after path-based manifest selection
        manifest: false, // Prevents hardcoding static manifest link into index.html
        workbox: {
          importScripts: ['/sw-push.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              // Read-only Emergency APIs (never cache auth or health endpoints): Network-first with fast timeout & offline cache fallback
              urlPattern: ({ url, request }) =>
                request.method === 'GET' &&
                url.pathname.startsWith('/api/') &&
                !url.pathname.startsWith('/api/auth/') &&
                !url.pathname.startsWith('/api/health'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'campus-shield-api-cache',
                networkTimeoutSeconds: 3,
                expiration: {
                  maxEntries: 100,
                  maxAgeSeconds: 24 * 60 * 60
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              // WebSockets: Strictly Network-Only (no caching)
              urlPattern: ({ url }) => url.pathname.startsWith('/socket.io'),
              handler: 'NetworkOnly'
            },
            {
              // Static assets & icons: Stale-While-Revalidate
              urlPattern: ({ request, url }) =>
                request.destination === 'image' ||
                request.destination === 'font' ||
                url.pathname.startsWith('/icons/'),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'campus-shield-static-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 30 * 24 * 60 * 60
                }
              }
            }
          ]
        }
      })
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
