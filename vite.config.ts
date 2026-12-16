import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { createReadStream, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Plugin } from 'vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// PDF.js requests these named assets only for documents that need them
// (embedded CJK text, standard fonts, JPX/JBIG2 scans, or ICC colours).
function pdfResources(): Plugin {
  const require = createRequire(import.meta.url);
  const engineDir = path.dirname(require.resolve('pdfjs-dist/package.json'));
  const sources = new Map<string, string>();
  for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
    const directory = path.join(engineDir, folder);
    for (const file of readdirSync(directory, { withFileTypes: true })) {
      if (file.isFile()) sources.set(`pdf-resources/${folder}/${file.name}`, path.join(directory, file.name));
    }
  }
  return {
    name: 'local-pdf-resources',
    buildStart() {
      if (this.meta.watchMode) return;
      for (const [fileName, source] of sources) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(source) });
      }
    },
    configureServer(server) {
      server.middlewares.use('/pdf-resources', (req, res, next) => {
        const [requestPath] = (req.url || '').split('?');
        const source = sources.get('pdf-resources' + requestPath);
        if (!source) return next();
        res.setHeader('Content-Type', source.endsWith('.wasm') ? 'application/wasm'
          : source.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        createReadStream(source).pipe(res);
      });
    }
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(), 
      tailwindcss(),
      pdfResources(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        includeAssets: [
          'favicon.ico',
          'favicon.png',
          'apple-touch-icon.png',
          'icon-192.png',
          'icon-512.png',
          'pwa-maskable-192x192.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Dijital Kütüphanem',
          short_name: 'Kütüphanem',
          description: 'Premium Personal Library & Lifelong Learning System',
          theme_color: '#440405',
          background_color: '#F8F5EF',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: "Canlı Masaüstü Widget'ı",
              short_name: 'Widget',
              description: 'Günün Vecizesi & Canlı Okuma Takip Widgetı',
              url: '/?widget=true',
              icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Günün Vecizesi & Hikmeti',
              short_name: 'Günün Vecizesi',
              description: 'Günün vecizesi ve hikmetli sözü',
              url: '/?tab=today&action=wisdom',
              icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: "Kur'an-ı Kerim",
              short_name: "Kur'an-ı Kerim",
              description: "Kur'an-ı Kerim okuma ve dinleme",
              url: '/?tab=explore&sub=quran',
              icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
          widgets: [
            {
              name: 'Dijital Kütüphanem Canlı Widget',
              short_name: 'Kütüphanem Widget',
              description: 'Günün Vecizesi & Günlük Okuma Takibi',
              tag: 'reading-widget',
              template: 'reading-widget',
              data: '/?widget=true',
              type: 'text/html',
              icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
        } as any,
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5MB limit
          importScripts: ['/notifications-sw.js'],
          globPatterns: ['**/*.{js,mjs,css,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/pdf-resources/**'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallback: null,
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'html-pages-v8',
                networkTimeoutSeconds: 3,
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    server: {
      allowedHosts: true as const,
      hmr: false,
      watch: null,
    },
  };
});
