
  import { defineConfig, type Plugin } from 'vite';
  import react from '@vitejs/plugin-react';
  import tailwindcss from '@tailwindcss/vite';
  import { VitePWA } from 'vite-plugin-pwa';
  import path from 'path';

  // The dictionary of the app's language (src/i18n/dictionary.ts) is asked for by the page itself, at the same time as the main
  // file: otherwise its request would wait for the main file to arrive and run. Same choice as i18n/detectLanguage.ts.
  const languageHint: Plugin = {
    name: 'diorame-language-hint',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return html;
        const file = (lang: string) => {
          const chunk = Object.values(bundle).find(c => c.type === 'chunk' && c.facadeModuleId?.endsWith(`/i18n/dictionaries/${lang}.ts`));
          if (!chunk) throw new Error(`language hint: no file for «${lang}»`);
          return '/' + chunk.fileName;
        };
        return html.replace('<script type="module"', `<script>
        (function () {
          var lang; try { lang = localStorage.getItem('diorame-language'); } catch (_) { /* no storage */ }
          if (lang !== 'en' && lang !== 'es') lang = /^es/i.test(navigator.language) ? 'es' : 'en';
          var link = document.createElement('link');
          link.rel = 'modulepreload';
          link.crossOrigin = '';
          link.href = { en: '${file('en')}', es: '${file('es')}' }[lang];
          document.head.appendChild(link);
        })();
      </script>
      <script type="module"`);
      },
    },
  };

  const HELP_PICTURE = /newui\/help\/drawing\/.*\.webp$/;

  export default defineConfig({
    plugins: [
      react(),
      languageHint,
      tailwindcss(),
      // PWA — service worker (generateSW). registerType 'prompt': el SW nuevo
      // espera hasta que el usuario confirme (toast de PwaUpdatePrompt). NO skipWaiting automático.
      VitePWA({
        registerType: 'prompt',
        injectRegister: null,   // registro manual en PwaUpdatePrompt.tsx (evita doble registro)
        manifest: false,        // YA servimos public/manifest.webmanifest — no duplicar
        workbox: {
          // App-shell + iconos + manifest + fuentes. PNG incluido por los iconos; las
          // texturas grandes (>2 MiB) las excluye el cap default, y además globIgnores
          // explícito. woff2: fuentes self-hosted (@fontsource) → precache para offline.
          // webp: only these. The drawn tools, and the picture of the welcome when its video does not arrive.
          globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}', 'assets/new-tools-*.webp', 'welcome-illustrations/*.webp'],
          globIgnores: ['**/welcome-videos/**', '**/texture-*.{png,webp}', '**/textures/superRiso/**', '**/psdRead.worker-*.js', '**/psdCompose-*.js', '**/svgRead.worker-*.js', '**/svgOpen-*.js', '**/ConnectionTest-*.js', '**/trystero-*.js', '**/arTable-*.js', '**/three-*.js', '**/logo-symbol-ui-*.png', '**/owl-qr-*.png', '**/assets/help/**', '**/Help-*.{js,css}', 'share-sw.js', 'compartir/**'],  // logo-symbol-ui: only with ?interfaz=actual; owl-qr: the code to send a drawing, which needs the network; Help and its pictures: only for whoever opens it; ag-psd: only for whoever opens a PSD; svgRead and svgOpen, the SVG reader: only for whoever opens an SVG; ConnectionTest: a measuring page with its own libraries, only with ?conexion=1; arTable and three: the table on Android, only once it is asked for
          // «Compartir → Diorame»: the handler of the manifest's share_target, public/share-target.js.
          importScripts: ['share-target.js'],
          navigateFallback: '/index.html',   // SPA offline
          // ?conexion: its chunk is out of the precache (globIgnores), so its page must not open on the precached
          // shell either. An installed version that has not updated yet would ask the network for a chunk the last deploy
          // deleted («Algo ha fallado», and reloading brought the same shell back). From the network the page is always whole.
          // The viewer's pages (?ver) go to the network too, with the shell only as a spare: runtimeCaching below.
          // /compartir/ is another worker's (public/share-sw.js).
          navigateFallbackDenylist: [/\/welcome-videos\//, /\/tour\/video\//, /[?&]conexion(=|&|$)/, /[?&]ver(=|&|$)/, /^\/compartir\//],  // los .mp4 NUNCA caen al fallback HTML
          cleanupOutdatedCaches: true,       // purga precaches viejos al activar
          // The first visit too: once the offline copy is in, the page that is open takes its files from it. Without this, a
          // tab left open since its first visit asked the network for a file that a deploy had deleted. It does not bring a
          // new version forward: that one still waits for «Recargar».
          clientsClaim: true,
          // maximumFileSizeToCacheInBytes: default 2 MiB → texturas grandes fuera del PRECACHE
          // (siguen fuera; se cachean por RUNTIME abajo, no por precache).
          runtimeCaching: [
            {
              // The diorama viewer's page (?ver, a shared link or a file shared to the app): its HTML comes from the
              // network, so whoever opens a link sees the published viewer and not the one kept from an earlier visit.
              // Offline it opens on the precached shell, whose chunks are precached with it: a shared file still opens.
              // Nothing is stored: a kept HTML would name chunks that the next deploy deletes. ?conexion needs the network
              // anyway and has no spare (an old shell there would ask for files a deploy deleted).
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
              // El vídeo del tour (tour/video/*.mp4) sigue la misma estrategia.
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
              // Pictures that are not needed to draw, out of the precache: the covers of the tour (its video needs the network), the
              // owl of a wait (asked for as soon as the app opens) and of the code to send, and the logo of the interface before this one
              // (?interfaz=actual). Once seen they are there offline; the covers have no hash, so each time they are looked for again.
              urlPattern: /\/(tour\/tour-\w+\.webp|assets\/(logo-symbol-ui|owl-qr|owl-wait)-[\w-]+\.(webp|png))$/,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'diorame-new-interface',  // kept, so that what it held until v3.91 goes as these come in
                expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 60 },
                cacheableResponse: { statuses: [0, 200] },
                matchOptions: { ignoreVary: true },  // as with the help, below
              },
            },
            {
              // The help of the new interface (newui/help/door.tsx): out of the precache too, for whoever opens it. What has been
              // seen of it is there offline.
              urlPattern: /\/assets\/(help\/[\w-]+\.webp|Help-[\w-]+\.(js|css))$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'diorame-help',
                expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 60 },
                cacheableResponse: { statuses: [0, 200] },
                matchOptions: { ignoreVary: true },  // a server that says `Vary: Origin` would hide from the cache its own copy
              },
            },
            {
              // Pósters de los vídeos del welcome (public/welcome-posters/N.webp, 6–64 KB): el primer fotograma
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
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      target: 'esnext',
      outDir: 'build',
      // dior-render.js (the .dior renderer the Super Riso Lab imports cross-origin) is NOT built here: it is a second,
      // self-contained build (vite.dior-render.config.ts, run by `npm run build`), so the Lab never depends on a hashed
      // chunk that the next deploy deletes (a cached dior-render.js would import a chunk that is gone).
      // React goes in its own chunk: the app's chunk had reached the 1 MB precache limit of
      // tools/build-guards/check-build.mjs. Same files precached, one more request in parallel, and a deploy that only
      // changes the app leaves React's chunk hash (and its cache) as it was.
      // The pictures of the help are files, however small: inside its code they would be downloaded all at once.
      assetsInlineLimit: file => (HELP_PICTURE.test(file.replace(/\\/g, '/')) ? false : undefined),
      rollupOptions: {
        output: {
          assetFileNames: ({ originalFileNames }) => (originalFileNames.some(name => HELP_PICTURE.test(name.replace(/\\/g, '/'))) ? 'assets/help/[name]-[hash][extname]' : 'assets/[name]-[hash][extname]'),
          manualChunks(id) {
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
            // «Enviar al móvil»: Trystero under a name of its own, so the precache can leave it out (globIgnores).
            // It only works with network, and it imports nothing of the app: its file name does not change with a deploy.
            if (/\/node_modules\/@trystero-p2p\/torrent\//.test(id)) return 'trystero-torrent';
            // The table on Android: three.js, out of the precache as well, with a name that a deploy does not change.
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