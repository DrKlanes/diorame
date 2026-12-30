// Build guards (v3.26.91), run by `npm run build` after both Vite builds (and so by the CI before every deploy).
// Fails the build when:
//  1. build/dior-render.js stops being self-contained: it imports a chunk (static or dynamic), it does not export exactly
//     frameOf, parseDior, renderDior and paletteOf (v3.26.109), or a file it points at (new URL(..., import.meta.url)) is missing. The Super
//     Riso Lab imports it from another domain and a cached copy must survive the next deploy (REFERENCE.md §8).
//  2. the service-worker precache grows: total over PRECACHE_MAX_BYTES, one file over FILE_MAX_BYTES, an image over
//     IMAGE_MAX_BYTES or any video. Heavy media go to runtime caching or the network, never to the precache (every
//     install of a new version competes with the first load for them).
//  3. the manifest declares a share target and the service worker does not carry its handler (v3.31.45): Android would
//     offer «Compartir → Diorame» and the share would end in the host's error page (it refuses a POST).
//  4. the precached shell can ask for a file it does not carry (v3.31.50): a version that has not updated yet would ask the
//     network for a chunk the last deploy deleted. Every import of every precached chunk is followed; what is out of the
//     precache must be in OUT_OF_CACHE (its failure is told, with a way to reload) or in OFF_SHELL_PAGES (a page that
//     does not open on the precached shell). Nothing the app needs to start may be out, listed or not.
//  5. sw.js does not answer SKIP_WAITING: «Recargar» would bring the old version back for ever.
// Usage: node tools/build-guards/check-build.mjs [buildDir]   (exit code 1 on failure)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PRECACHE_MAX_BYTES = 3.5 * 1024 * 1024;
// 750 KB since v3.36.2, with the app's main file at 693: what is not needed to start drawing goes in a file of its own
// (src/utils/lazyPiece.ts) before this is raised (docs/arranque-ligero.md).
export const FILE_MAX_BYTES = 750 * 1024;
export const IMAGE_MAX_BYTES = 300 * 1024;
const MEDIA = /\.(mp4|webm|mov|m4v|mp3|wav|ogg)$/i;
const IMAGE = /\.(png|jpe?g|webp|avif|gif)$/i;
export const CONTRACT = ['frameOf', 'paletteOf', 'parseDior', 'renderDior'];

/** Problems of dior-render.js's text. `exists(rel)` tells whether a file next to it exists. */
export function checkDiorRender(code, exists = () => true) {
	const problems = [];
	const statics = [...code.matchAll(/\bimport\s*(?:[\w$*{}\s,]+?\s*from\s*)?["'`]([^"'`]+)["'`]/g)].map(m => m[1]);
	if (statics.length) problems.push(`imports other modules (${statics.join(', ')}): a cached copy breaks when a deploy deletes them`);
	if (/\bimport\s*\(/.test(code)) problems.push('has a dynamic import(): it must be one self-contained file');
	if (/textures\/superRiso/.test(code)) problems.push('contains the Super Riso engine, which loads /textures/superRiso/*.png from the importing page\'s origin');
	const blocks = [...code.matchAll(/\bexport\s*\{([^}]*)\}/g)];
	const names = blocks.flatMap(b => b[1].split(',').map(s => s.trim()).filter(Boolean).map(s => s.split(/\s+as\s+/).pop().trim())).sort();
	if (names.join() !== [...CONTRACT].sort().join()) problems.push(`exports [${names.join(', ')}], the contract is exactly [${CONTRACT.join(', ')}]`);
	for (const m of code.matchAll(/new URL\(\s*["'`]([^"'`]+)["'`]\s*,\s*import\.meta\.url\s*\)/g)) if (!exists(m[1])) problems.push(`points at ${m[1]}, which is not in the build`);
	// minified code passes the URL through a variable: every "./assets/x" or "assets/x" string literal must exist
	for (const m of code.matchAll(/["'`](\.?\/?assets\/[^"'`]+)["'`]/g)) if (!exists(m[1])) problems.push(`refers to ${m[1]}, which is not in the build`);
	return problems;
}

/** Problems of the precache list: entries [{url, bytes}]. */
export function checkPrecache(entries) {
	const problems = [];
	const total = entries.reduce((a, e) => a + e.bytes, 0);
	if (total > PRECACHE_MAX_BYTES) problems.push(`precache is ${(total / 1048576).toFixed(2)} MB (limit ${(PRECACHE_MAX_BYTES / 1048576).toFixed(1)} MB)`);
	for (const e of entries) {
		if (MEDIA.test(e.url)) problems.push(`precaches a video/audio file: ${e.url}`);
		else if (IMAGE.test(e.url) && e.bytes > IMAGE_MAX_BYTES) problems.push(`precaches a ${(e.bytes / 1024).toFixed(0)} KB image (limit ${IMAGE_MAX_BYTES / 1024} KB): ${e.url}`);
		else if (e.bytes > FILE_MAX_BYTES) problems.push(`precaches a ${(e.bytes / 1024).toFixed(0)} KB file (limit ${FILE_MAX_BYTES / 1024} KB): ${e.url}`);
	}
	return problems;
}

export const SHARE_SCRIPT = 'share-target.js';
/** The small worker of the address the shares are sent to (v3.31.50). */
export const SHARE_WORKER = 'share-sw.js';
const imports = text => new RegExp(`importScripts\\(\\s*["'\`]/?${SHARE_SCRIPT.replace('.', '\\.')}["'\`]`).test(text);
/** Problems of a manifest that takes shares: both workers must import the script that receives them, and it must be there.
 *  `read(rel)` gives the text of a file of the build, or null. */
export function checkShareTarget(manifest, read) {
	const target = manifest && manifest.share_target;
	if (!target || target.method !== 'POST') return [];   // a GET share needs no worker
	const problems = [];
	for (const worker of [SHARE_WORKER, 'sw.js']) {
		const text = read(worker);
		if (text === null) problems.push(`manifest declares a file share_target and there is no ${worker} to receive it`);
		else if (!imports(text)) problems.push(`manifest declares a file share_target and ${worker} does not import ${SHARE_SCRIPT}`);
	}
	if (read(SHARE_SCRIPT) === null) problems.push(`${SHARE_SCRIPT} is not in the build`);
	return problems;
}

/** Pages with their own chunk, and the word in their address: a chunk left out of the precache needs its page left out of
 *  the precached shell (workbox navigateFallbackDenylist), or an old shell asks for a chunk that is gone. */
export const OFF_SHELL_PAGES = [{ chunk: /^ConnectionTest-[^/]+\.js$/, address: 'conexion', from: /^index-/ }];
/** Chunks left out of the precache whose failure is told on screen, with «Recargar»; `told` is the source that does it
 *  (tests/buildGuards.test.ts checks that it catches). A chunk goes here only once that is written. `through`: the only
 *  import()s that may bring it along, the ones that source catches; anything else that needed it would just break.
 *  `from`: the only chunk that may ask for it (or, with `through`, for those): the one `told` is built into. */
export const OUT_OF_CACHE = [
	{ chunk: /^trystero(-torrent)?-[^/]+\.js$/, through: /^(SendPanel|ReceiveDior|SendCard)-[^/]+\.js$/, from: /^sendLazy-/, told: 'src/components/strata/send/sendLazy.tsx' },
	{ chunk: /^arTable-[^/]+\.js$/, from: /^TableHost-/, told: 'src/components/strata/table/TableHost.tsx' },
	{ chunk: /^psdCompose-[^/]+\.js$/, from: /^importPieces-/, told: 'src/utils/psdImport.ts' },
	{ chunk: /^psdRead\.worker-[^/]+\.js$/, from: /^importPieces-/, told: 'src/utils/psdImport.ts' },
	{ chunk: /^svgOpen-[^/]+\.js$/, from: /^importPieces-/, told: 'src/utils/svgImport.ts' },
	{ chunk: /^svgRead\.worker-[^/]+\.js$/, from: /^importPieces-/, told: 'src/utils/svgImport.ts' },
	{ chunk: /^NewInterface-[^/]+\.js$/, from: /^index-/, told: 'src/components/strata/newInterfaceLazy.tsx' },
	{ chunk: /^ViewerLook-[^/]+\.js$/, from: /^index-/, told: 'src/components/strata/viewer/look.ts' },
];

/** What a built chunk asks for: static imports, import()s and workers (`new URL("/assets/x.js", …)`), as file names. */
export function chunkRefs(code) {
	const names = re => [...new Set([...code.matchAll(re)].map(m => m[1]))];
	return {
		statics: names(/\b(?:from|import)\s*["'`]\.\/([^"'`/]+\.js)["'`]/g),
		dynamics: names(/\bimport\s*\(\s*["'`]\.\/([^"'`/]+\.js)["'`]/g),
		workers: names(/["'`]\/assets\/([^"'`/]+\.js)["'`]/g),
	};
}

/** Problems of the precached shell. `chunks`: the text of every script of build/assets, by file name. */
export function checkShell({ html, chunks, urls, swText }) {
	const problems = [];
	const precached = new Set(urls.filter(u => /^\/?assets\/[^/]+\.js$/.test(u)).map(u => u.replace(/^\/?assets\//, '')));
	const entries = [...html.matchAll(/(?:src|href)=["']\/assets\/([^"'/]+\.js)["']/g)].map(m => m[1]);
	if (!entries.length) problems.push('index.html names no script of assets/: the shell cannot be checked');

	// The shell's own page, and what it is dressed with.
	const kept = new Set(urls.map(u => u.replace(/^\//, '').split('?')[0]));
	for (const url of ['index.html', ...[...html.matchAll(/href=["']\/(assets\/[^"'/]+\.css)["']/g)].map(m => m[1])]) if (!kept.has(url)) problems.push(`${url} is out of the precache: the app would not open offline, or not as it should`);

	// What the app needs to start: the scripts of index.html and everything they import statically. All of it, precached.
	const withStatics = roots => {
		const seen = new Set(), queue = [...roots];
		while (queue.length) {
			const name = queue.pop();
			if (seen.has(name)) continue;
			seen.add(name);
			if (precached.has(name) && chunks[name] !== undefined) queue.push(...chunkRefs(chunks[name]).statics);
		}
		return seen;
	};
	const start = withStatics(entries);
	for (const name of start) if (!precached.has(name)) problems.push(`${name} is needed to start the app and is out of the precache`);
	const parts = new Set([...precached].flatMap(name => chunkRefs(chunks[name] ?? '').dynamics).filter(name => precached.has(name)));
	for (const part of parts) for (const name of withStatics([part])) {
		const known = OUT_OF_CACHE.find(k => k.chunk.test(name));
		if (known?.through && !precached.has(name) && !known.through.test(part)) problems.push(`${part} brings ${name}, which is out of the precache, and only ${known.through} tell that failure`);
	}

	for (const name of precached) {
		if (chunks[name] === undefined) { problems.push(`precaches ${name}, which is not in the build`); continue; }
		const { statics, dynamics, workers } = chunkRefs(chunks[name]);
		for (const [how, list] of [['imports', statics], ['asks for', dynamics], ['starts the worker', workers]]) for (const ref of list) {
			if (precached.has(ref) || start.has(ref)) continue;
			if (chunks[ref] === undefined) problems.push(`${name} ${how} ${ref}, which is not in the build`);
			// Told, but only where it is asked for by whoever tells it. One with `through` comes inside those parts: seen above.
			else if (OUT_OF_CACHE.some(known => known.chunk.test(ref) && (known.through ? how === 'imports' : how !== 'imports' && known.from.test(name)))) continue;
			else if (how === 'asks for' && OFF_SHELL_PAGES.some(page => page.chunk.test(ref) && page.from.test(name))) continue;
			else problems.push(`${name} (precached) ${how} ${ref}, which is out of the precache: precache it, or tell its failure and add it to OUT_OF_CACHE`);
		}
		// A part of `through` may bring another along: the import() that asked for the first one fails, and is caught.
		for (const known of OUT_OF_CACHE) if (known.through && !known.from.test(name) && !known.through.test(name)) for (const ref of [...statics, ...dynamics]) {
			if (known.through.test(ref)) problems.push(`${name} asks for ${ref}, which needs a chunk out of the precache, and only ${known.from} tells its failure`);
		}
	}

	const files = Object.keys(chunks);
	for (const { chunk } of [...OUT_OF_CACHE, ...OFF_SHELL_PAGES]) if (!files.some(f => chunk.test(f))) problems.push(`no chunk of the build is ${chunk}: its entry in check-build.mjs is stale, or the chunk changed its name`);
	for (const page of OFF_SHELL_PAGES) {
		if ([...precached].some(f => page.chunk.test(f))) continue;
		// Workbox writes `new NavigationRoute(handler,{denylist:[/…/,/…/]})`: the list runs to the end of that object.
		const from = swText.indexOf('denylist:'), denied = from < 0 ? '' : swText.slice(from, swText.indexOf('}', from));
		if (!denied.includes(page.address)) problems.push(`?${page.address} has its chunk out of the precache and still opens on the precached shell: add it to navigateFallbackDenylist`);
	}
	return problems;
}

/** The worker waits for the update to be accepted: without this answer it waits for ever, and «Recargar» does nothing. */
export function checkTakeover(swText) {
	return /addEventListener\(\s*["'`]message["'`][^;]{0,200}SKIP_WAITING[^;]{0,120}\.skipWaiting\(\)/.test(swText) ? [] : ['sw.js does not answer SKIP_WAITING: «Recargar» would never reach a new version'];
}

/** The precache URLs written by Workbox in sw.js; null when sw.js is not a Workbox precache (the kill-switch). */
export function precacheUrls(swText) {
	if (!/precacheAndRoute\(/.test(swText)) return null;
	return [...swText.matchAll(/\burl:"([^"]+)"/g)].map(m => m[1]);
}

function main(dir) {
	const problems = [];
	const dr = path.join(dir, 'dior-render.js');
	if (!fs.existsSync(dr)) problems.push('build/dior-render.js is missing (the Super Riso Lab imports it)');
	else problems.push(...checkDiorRender(fs.readFileSync(dr, 'utf8'), rel => fs.existsSync(path.join(dir, rel.replace(/^\.?\//, '')))).map(p => 'dior-render.js ' + p));
	const read = rel => { const f = path.join(dir, rel); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
	const manifest = read('manifest.webmanifest'), swText = read('sw.js');
	if (manifest !== null) problems.push(...checkShareTarget(JSON.parse(manifest), read));
	let summary = 'no sw.js';
	if (swText !== null) {
		const urls = precacheUrls(swText);
		if (urls === null) summary = 'sw.js has no Workbox precache (kill-switch?): precache not checked';
		else {
			// One file that is not there, and the whole worker fails to install; without its own library it does not even start.
			for (const url of [...urls.map(u => u.split('?')[0]), ...[...swText.matchAll(/["'`]\.\/(workbox-[^"'`/]+)["'`]/g)].map(m => m[1].replace(/(\.js)?$/, '.js'))]) if (!fs.existsSync(path.join(dir, url))) problems.push(`sw.js needs ${url}, which is not in the build`);
			const entries = urls.map(url => { const f = path.join(dir, url.split('?')[0]); return { url, bytes: fs.existsSync(f) ? fs.statSync(f).size : 0 }; });
			const scripts = fs.readdirSync(path.join(dir, 'assets')).filter(f => f.endsWith('.js'));
			problems.push(...checkPrecache(entries), ...checkTakeover(swText));
			problems.push(...checkShell({ html: read('index.html') ?? '', chunks: Object.fromEntries(scripts.map(f => [f, read('assets/' + f)])), urls, swText }));
			summary = `precache ${entries.length} files, ${(entries.reduce((a, e) => a + e.bytes, 0) / 1048576).toFixed(2)} MB, and it asks for nothing it does not carry`;
		}
	}
	if (problems.length) { console.error('✗ build guards:\n  - ' + problems.join('\n  - ')); process.exit(1); }
	console.log(`✓ build guards: dior-render.js self-contained (${(fs.statSync(dr).size / 1024).toFixed(0)} KB, exports ${CONTRACT.join(', ')}); ${summary}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(path.resolve(process.argv[2] || 'build'));
