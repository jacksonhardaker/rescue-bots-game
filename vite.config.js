import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function generateOfflineAssetsPlugin(mode) {
  return {
    name: 'rescue-bots-offline-sw',
    closeBundle() {
      // Only generate sw.js & manifest.webmanifest during the main index.html build
      if (mode === 'botcheck' || mode === 'modelcheck') return;

      const outDir = fileURLToPath(new URL('./docs', import.meta.url));
      const indexPath = path.join(outDir, 'index.html');
      if (!fs.existsSync(indexPath)) return;

      const htmlBytes = fs.readFileSync(indexPath);
      const buildHash = crypto.createHash('sha256').update(htmlBytes).digest('hex').slice(0, 12);
      const cacheName = `rb-offline-${buildHash}`;

      const manifest = {
        name: 'Griffin Rock Rescue Bots: 3D Open World',
        short_name: 'Rescue Bots',
        description: 'Offline-ready 3D open-world Rescue Bots adventure on Griffin Rock.',
        start_url: './index.html',
        scope: './',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#0f172a',
        theme_color: '#0284c7'
      };
      fs.writeFileSync(
        path.join(outDir, 'manifest.webmanifest'),
        JSON.stringify(manifest, null, 2) + '\n',
        'utf8'
      );

      const swSource = `// Griffin Rock Rescue Bots — Offline Service Worker (Build ${buildHash})
const CACHE_NAME = '${cacheName}';
const FONT_CACHE = 'rb-fonts-v1';
const PRECACHE_URLS = ['./', './index.html', './manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(new Request(url, { cache: 'reload' }));
            if (response && response.ok) {
              await cache.put(url, response.clone());
            }
          } catch {
            // Ignore individual precache failures if already offline
          }
        })
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('rb-offline-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Cache Google Fonts with Stale-While-Revalidate so offline typography stays crisp
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              cache.put(request, res.clone());
            }
            return res;
          })
          .catch(() => cached || new Response('', { status: 504, statusText: 'Offline' }));
        return cached || networkPromise;
      })
    );
    return;
  }

  // Only handle same-origin app requests
  if (url.origin !== self.location.origin) return;

  // Never intercept service worker script requests with stale cache
  if (url.pathname.endsWith('/sw.js') || url.pathname === '/sw.js') {
    event.respondWith(fetch(request));
    return;
  }

  // App shell navigations: serve cached versioned shell immediately for instant offline play
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = (await cache.match('./index.html')) || (await cache.match('./')) || (await cache.match(request));
        if (cached) return cached;
        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.ok) {
            cache.put('./index.html', networkRes.clone());
          }
          return networkRes;
        } catch {
          return new Response('Offline — please reconnect once to cache Griffin Rock Rescue Bots.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        }
      })
    );
    return;
  }

  // Same-origin static assets (manifest, botcheck, modelcheck, etc.): cache-first with network fallback
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const networkRes = await fetch(request);
        if (networkRes && networkRes.ok) {
          cache.put(request, networkRes.clone());
        }
        return networkRes;
      } catch {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })
  );
});
`;
      fs.writeFileSync(path.join(outDir, 'sw.js'), swSource, 'utf8');
      console.log(`[offline-sw] Generated docs/sw.js (${cacheName}) & docs/manifest.webmanifest`);
    }
  };
}

export default defineConfig(({ mode }) => {
  const inputFile = mode === 'botcheck'
    ? './botcheck.html'
    : (mode === 'modelcheck' ? './modelcheck.html' : './index.html');
  return {
    plugins: [viteSingleFile(), generateOfflineAssetsPlugin(mode)],
    build: {
      outDir: 'docs',
      emptyOutDir: false,
      target: 'esnext',
      assetsInlineLimit: 100000000,
      chunkSizeWarningLimit: 100000,
      rollupOptions: {
        input: fileURLToPath(new URL(inputFile, import.meta.url))
      }
    }
  };
});
