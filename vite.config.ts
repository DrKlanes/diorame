
  import { defineConfig } from 'vite';
  import react from '@vitejs/plugin-react';
  import tailwindcss from '@tailwindcss/vite';
  import { VitePWA } from 'vite-plugin-pwa';
  import path from 'path';

  export default defineConfig({
    plugins: [
      react(),
      tailwindcss(),
      // PWA Fase 1 — service worker (generateSW). registerType 'prompt': el SW nuevo
      // espera hasta que el usuario confirme (toast en Fase 2). NO skipWaiting automático.
      VitePWA({
        registerType: 'prompt',
        injectRegister: null,   // registro manual en src/pwa.ts (evita doble registro)
        manifest: false,        // YA servimos public/manifest.webmanifest — no duplicar
        workbox: {
          // App-shell + iconos + manifest + fuentes. PNG incluido por los iconos; las
          // texturas grandes (>2 MiB) las excluye el cap default, y además globIgnores
          // explícito. woff2: fuentes self-hosted (@fontsource) → precache para offline.
          globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}', 'tour/*.webp'],  // covers of the tour modal (offline)
          globIgnores: ['**/welcome-videos/**', '**/texture-*.{png,webp}', '**/textures/superRiso/**', '**/psdRead.worker-*.js', '**/psdCompose-*.js', '**/ConnectionTest-*.js', '**/trystero-*.js', '**/arTable-*.js', '**/three-*.js', 'share-sw.js', 'compartir/**'],  // ag-psd (v3.30.9): only for whoever opens a PSD; ConnectionTest (v3.31.44): a measuring page with its own libraries, only with ?conexion=1; arTable and three (v3.32.0): the table on Android, only once it is asked for
          // «Compartir → Diorame» (v3.31.45): the handler of the manifest's share_target, public/share-target.js.
          importScripts: ['share-target.js'],
          navigateFallback: '/index.html',   // SPA offline
          // ?conexion (v3.31.47): its chunk is out of the precache (globIgnores), so its page must not open on the precached
          // shell either. An installed version that has not updated yet would ask the network for a chunk the last deploy
          // deleted («Algo ha fallado», and reloading brought the same shell back). From the network the page is always whole.
          // The viewer's pages (?ver, v3.31.50) go to the network too, with the shell only as a spare: runtimeCaching below.
          // /compartir/ is another worker's (public/share-sw.js).
          navigateFallbackDenylist: [/\/welcome-videos\//, /\/tour\/video\//, /[?&]conexion(=|&|$)/, /[?&]ver(=|&|$)/, /^\/compartir\//],  // los .mp4 NUNCA caen al fallback HTML
          cleanupOutdatedCaches: true,       // purga precaches viejos al activar
          // maximumFileSizeToCacheInBytes: default 2 MiB → texturas grandes fuera del PRECACHE
          // (siguen fuera; se cachean por RUNTIME abajo, no por precache).
          runtimeCaching: [
            {
              // The diorama viewer's page (?ver, a shared link or a file shared to the app; v3.31.50): its HTML comes from the
              // network, so whoever opens a link sees the published viewer and not the one kept from an earlier visit.
              // Offline it opens on the precached shell, whose chunks are precached with it: a shared file still opens.
              // Nothing is stored: a kept HTML would name chunks that the next deploy deletes. ?conexion needs the network
              // anyway and has no spare (an old shell there is the failure v3.31.47 fixed).
              urlPattern: ({ request, url }) => request.mode === 'navigate' && url.searchParams.has('ver') && !url.searchParams.has('conexion'),
              handler: 'NetworkOnly',
              options: {
                // Asked again to the server, and not to the browser's own cache, where the host lets a page live for ten
                // minutes: a deploy in between deletes the chunks it names. After 8 s without an answer, the spare.
                plugins: [{ requestWillFetch: async ({ request }) => new Request(request.url, { cache: 'no-cache', signal: AbortSignal.timeout?.(8000) }) }],
                precacheFallback: { fallbackURL: '/index.html' },
              },
            },
            {
              // Vídeos del welcome (welcome-videos/*.mp4): NetworkOnly → el SW reenvía la
              // petición tal cual (Range header intacto) y devuelve el 206 Partial Content del
              // servidor SIN cachear ni transformar. Resultado: streaming idéntico a sin SW.
              // (Sin esto, las Range requests de <video> que pasan por el fetch handler se
              // rompen → el vídeo se para tras ~1s o descarga a trompicones.) NO cachea: los
              // vídeos siguen bajo demanda, sin offline, por diseño.
              // El vídeo del tour (tour/video/*.mp4, v3.26.108) sigue la misma estrategia.
              urlPattern: /\/(welcome-videos|tour\/video)\/.*\.mp4$/,
              handler: 'NetworkOnly',
            },
            {
              // Texturas grandes (papel/grunge) bundleadas con hash: /assets/texture-paper-XXXX.webp
              // y texture-grunge-XXXX.png. El navegador las pide vía new Image().src → el SW
              // intercepta. CacheFirst: tras la 1ª carga ONLINE quedan disponibles OFFLINE.
              // Inmutables (hash en el nombre) → cambio de textura = nueva URL, sin staleness.
              urlPattern: /\/assets\/texture-(paper|grunge)-[\w-]+\.(png|webp)$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'diorame-textures',
                expiration: {
                  maxEntries: 10,                    // tope anti-crecimiento (LRU evita acumular hashes viejos)
                  maxAgeSeconds: 60 * 60 * 24 * 60,  // 60 días (no caducan de facto; solo techo de higiene)
                },
                cacheableResponse: {
                  statuses: [0, 200],                // 200 normal; 0 por si alguna respuesta opaque
                },
              },
            },
            {
              // Pósters de los vídeos del welcome (public/welcome-posters/N.webp, 6–64 KB, v3.26.89): el primer fotograma
              // que se ve al instante mientras llega el vídeo. Fuera del precache (solo hace falta el del vídeo que toca);
              // CacheFirst: tras la 1ª vez, inmediato y offline. Sin hash: si cambia un vídeo, regenerar su póster con otro nombre.
              urlPattern: /\/welcome-posters\/\d+\.webp$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'diorame-welcome-posters',
                expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 60 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              // Texturas de Super Riso (public/textures/superRiso/*.png, ~1,4 MB): fuera del
              // precache (globIgnores) para no cargarlas a quien no usa el FX; solo las pide el
              // chunk del motor. CacheFirst: tras la 1ª carga, offline. Sin hash en el nombre:
              // si cambian, renombrarlas (o subir el cacheName) para que no se sirvan viejas.
              urlPattern: /\/textures\/superRiso\/[\w-]+\.png$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'diorame-superriso-textures',
                expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 60 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
      alias: {
        'sonner@2.0.3': 'sonner',
        'figma:asset/texture-paper.webp': path.resolve(__dirname, './src/assets/texture-paper.webp'),
        'figma:asset/texture-grunge.png': path.resolve(__dirname, './src/assets/texture-grunge.png'),
        'figma:asset/logo-symbol.png': path.resolve(__dirname, './src/assets/logo-symbol.png'),
        // 360 px copy of logo-symbol.png (1992 px, 1.6 MB) for the UI: shown at ≤ 120 px wide (v3.26.89)
        'figma:asset/logo-symbol-ui.png': path.resolve(__dirname, './src/assets/logo-symbol-ui.png'),
        'class-variance-authority@0.7.1': 'class-variance-authority',
        '@radix-ui/react-tooltip@1.1.8': '@radix-ui/react-tooltip',
        '@radix-ui/react-slot@1.1.2': '@radix-ui/react-slot',
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      target: 'esnext',
      outDir: 'build',
      // dior-render.js (the .dior renderer the Super Riso Lab imports cross-origin) is NOT built here: it is a second,
      // self-contained build (vite.dior-render.config.ts, run by `npm run build`), so the Lab never depends on a hashed
      // chunk that the next deploy deletes (v3.26.91; before, a cached dior-render.js imported a chunk that was gone).
      // React goes in its own chunk (v3.30.2): the app's chunk had reached the 1 MB precache limit of
      // tools/build-guards/check-build.mjs. Same files precached, one more request in parallel, and a deploy that only
      // changes the app leaves React's chunk hash (and its cache) as it was.
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
            // «Enviar al móvil» (v3.31.49): Trystero under a name of its own, so the precache can leave it out (globIgnores).
            // It only works with network, and it imports nothing of the app: its file name does not change with a deploy.
            if (/\/node_modules\/@trystero-p2p\/torrent\//.test(id)) return 'trystero-torrent';
            // The table on Android (v3.32.0): three.js, out of the precache as well, with a name that a deploy does not change.
            if (/\/node_modules\/three\//.test(id)) return 'three';
            if (/\/node_modules\/(trystero|@trystero-p2p|@noble)\//.test(id)) return 'trystero';
          },
        },
      },
    },
    server: {
      port: 3000,
      open: true,
    },
  });