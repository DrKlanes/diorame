// «Compartir → Diorame» (v3.31.45): the part of the service worker that receives a .dior shared to the installed app.
// Android (and desktop Chromium) deliver a share as a form POST to the manifest's share_target.action, and only a
// service worker can read it: this keeps the file in a cache of its own and sends the window to the diorama viewer,
// which opens it (src/utils/sharedDior.ts reads it back; tests/shareTarget.test.ts runs this file as it is).
// Imported by the Workbox worker (vite.config.ts, workbox.importScripts). A classic script: no imports, no build step.
// The names below are also in public/manifest.webmanifest and src/utils/sharedDior.ts; the test fails if they drift.
(function () {
	var PARAM = 'compartido';
	var ACTION = '/?ver&' + PARAM;
	var CACHE = 'diorame-shared';
	var KEY = '/__shared.dior';
	var MAX_BYTES = 50 * 1024 * 1024;

	// The first file of the form, whatever its field is called: of several shared at once, one opens.
	function fileOf(data) {
		var found = null;
		data.forEach(function (value) { if (!found && typeof value !== 'string') found = value; });
		return found;
	}

	// One slot: every share empties it first, so the viewer never shows the previous drawing as if it were this one, also
	// when this one brings no file or does not fit. Chrome for Android delivered shares without their file from 153 until
	// it was fixed (crbug 561685220: Chrome 154 on Android 15+; a new shell of the installed app on Android 14 and below).
	async function receive(request) {
		var file = null;
		try { file = fileOf(await request.formData()); } catch (e) { /* a body with no parts: nothing arrived */ }
		try {
			var cache = await caches.open(CACHE);
			await cache.delete(KEY);
			if (file && file.size > MAX_BYTES) await cache.put(KEY, new Response('', { headers: { 'X-Dior-Too-Big': '1' } }));
			else if (file) await cache.put(KEY, new Response(file, { headers: { 'Content-Type': 'application/octet-stream' } }));
		} catch (e) { /* no room, or no cache storage: the viewer says the file did not arrive */ }
		return Response.redirect(new URL(ACTION, self.location.origin).href, 303);
	}

	self.addEventListener('fetch', function (event) {
		var request = event.request;
		if (request.method !== 'POST') return;
		var url = new URL(request.url);
		if (url.origin !== self.location.origin || url.pathname !== '/' || !url.searchParams.has(PARAM)) return;
		event.respondWith(receive(request));
	});
})();
