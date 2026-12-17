// «Compartir → Diorame» (v3.31.45): the service worker's part, which receives a .dior shared to the installed app.
// Android (and desktop Chromium) deliver a share as a form POST to the manifest's share_target.action, and only a
// service worker can read it: this keeps the file in a cache of its own and sends the window to the diorama viewer,
// which opens it (src/utils/sharedDior.ts reads it back; tests/shareTarget.test.ts runs this file as it is).
// Two workers import it (v3.31.50): share-sw.js, a small one of its own for `/compartir/`, where the manifest sends
// shares now; and the app's Workbox worker (vite.config.ts, workbox.importScripts), for the installs whose manifest still
// names the address of v3.31.45 (`/?ver&compartido`). A classic script: no imports, no build step.
// The names below are also in public/manifest.webmanifest and src/utils/sharedDior.ts; the test fails if they drift.
(function () {
	var PARAM = 'compartido';
	var PATH = '/compartir/';
	var VIEWER = '/?ver&' + PARAM;
	var CACHE = 'diorame-shared';
	var KEY = '/__shared.dior';
	var MAX_BYTES = 50 * 1024 * 1024;
	// What the form may weigh around the file (its parts' headers, a title): past this, it is not read to the end.
	var MAX_FORM_BYTES = MAX_BYTES + 1024 * 1024;

	// A page of another site can send a form here as easily as Android: what it carries is not a share. Chrome shows a
	// worker `Origin` and not `Sec-Fetch-Site` [measured in Chrome 159]; both are asked, and only a clear «another site»
	// refuses. Nothing said, or `null`, passes: a real share may say nothing, and a page that hides where it comes from
	// cannot be told from one. All it would get is the viewer open on a drawing of its own.
	function fromAnotherSite(headers) {
		var site = headers.get('sec-fetch-site');
		if (site === 'cross-site') return true;
		var origin = headers.get('origin');
		return !!origin && origin !== 'null' && origin !== self.location.origin;
	}

	// The form, without ever holding more than MAX_FORM_BYTES. Chrome does not show a worker the length either [measured,
	// 159], so it is counted as it comes; a browser with no `request.body` reads it whole. `tooBig` or the FormData.
	async function formOf(request) {
		if (Number(request.headers.get('content-length')) > MAX_FORM_BYTES) return 'tooBig';
		if (!request.body || typeof TransformStream === 'undefined') return request.formData();
		var size = 0;
		var counted = request.body.pipeThrough(new TransformStream({
			transform: function (chunk, out) {
				size += chunk.byteLength;
				if (size > MAX_FORM_BYTES) out.error(new Error('too big'));
				else out.enqueue(chunk);
			},
		}));
		try {
			return await new Response(counted, { headers: { 'Content-Type': request.headers.get('content-type') || '' } }).formData();
		} catch (e) {
			if (size > MAX_FORM_BYTES) return 'tooBig';
			throw e;
		}
	}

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
		var file = null, tooBig = false;
		try {
			var form = await formOf(request);
			if (form === 'tooBig') tooBig = true;
			else file = fileOf(form);
		} catch (e) { /* a body with no parts: nothing arrived */ }
		if (file && file.size > MAX_BYTES) tooBig = true;
		try {
			var cache = await caches.open(CACHE);
			await cache.delete(KEY);
			if (tooBig) await cache.put(KEY, new Response('', { headers: { 'X-Dior-Too-Big': '1' } }));
			else if (file) await cache.put(KEY, new Response(file, { headers: { 'Content-Type': 'application/octet-stream' } }));
		} catch (e) { /* no room, or no cache storage: the viewer says the file did not arrive */ }
		return Response.redirect(new URL(VIEWER, self.location.origin).href, 303);
	}

	self.addEventListener('fetch', function (event) {
		var request = event.request;
		if (request.method !== 'POST') return;
		var url = new URL(request.url);
		if (url.origin !== self.location.origin || !url.searchParams.has(PARAM)) return;
		if (url.pathname !== '/' && url.pathname !== PATH) return;
		// Not a share: nothing is read and the kept drawing is not touched.
		if (fromAnotherSite(request.headers)) { event.respondWith(new Response(null, { status: 403 })); return; }
		event.respondWith(receive(request));
	});
})();
