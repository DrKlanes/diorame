// The service worker of `/compartir/` only (v3.31.50): where Android sends a .dior shared to the installed app.
// A share is a POST, and without an active worker it reaches the host, which refuses it with its own error page. The app's
// worker is active only once the whole offline copy is in (3,1 MB), and a new version of it waits until the old one is
// let go: the first share after installing could come before either. This one is two small files, so it is ready
// seconds after the first visit, and it takes over at once: it controls no page of the app, so there is none to break.
// Registered by src/utils/shareWorker.ts.
importScripts('/share-target.js');
self.addEventListener('install', function () { self.skipWaiting(); });
