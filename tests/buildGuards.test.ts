// Build guards (v3.26.91, tools/build-guards/check-build.mjs): `npm run build` runs them on the real build; these tests show
// they catch the failures they exist for, with what production actually served up to v3.26.87.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
// @ts-expect-error — plain .mjs tool without type declarations
import { OUT_OF_CACHE, checkDiorRender, checkPrecache, checkShareTarget, checkShell, checkTakeover, precacheUrls } from '../tools/build-guards/check-build.mjs';

// https://diorame.dumaker.com/dior-render.js as served by v3.26.87: it only re-exported hashed chunks, which the next
// deploy deleted, so a copy cached by the browser or the CDN imported files that no longer existed.
const DIOR_RENDER_3_26_87 = 'import{frameOf as f,parseDior as i,renderDior as m}from"./assets/diorRender-DjgoZQIQ.js";import"./assets/inknut-antiqua-latin-700-normal-VPLnRFzO.js";export{f as frameOf,i as parseDior,m as renderDior};';
const SELF_CONTAINED = 'const Ya="/assets/texture-paper-UDnKwmuf.png";const E=e=>new URL(e,import.meta.url).href;function of(){}async function nf(){}async function rf(){}async function pf(){}export{of as frameOf,nf as parseDior,rf as renderDior,pf as paletteOf};';

describe('build guard · dior-render.js', () => {
	it('fails on the v3.26.87 file (imports hashed chunks)', () => {
		const problems: string[] = checkDiorRender(DIOR_RENDER_3_26_87);
		expect(problems.some(p => p.includes('imports other modules'))).toBe(true);
	});
	it('passes a self-contained file with exactly the four exports', () => {
		expect(checkDiorRender(SELF_CONTAINED, () => true)).toEqual([]);
	});
	it('fails on a dynamic import()', () => {
		expect(checkDiorRender(SELF_CONTAINED.replace('function of(){}', 'function of(){return import("./assets/x-1.js")}')).length).toBeGreaterThan(0);
	});
	it('fails when an export of the contract is missing or one is added', () => {
		expect(checkDiorRender(SELF_CONTAINED.replace(',rf as renderDior', '')).some((p: string) => p.includes('contract'))).toBe(true);
		expect(checkDiorRender(SELF_CONTAINED.replace(',pf as paletteOf', '')).some((p: string) => p.includes('contract'))).toBe(true);
		expect(checkDiorRender(SELF_CONTAINED.replace('rf as renderDior', 'rf as renderDior,of as version')).some((p: string) => p.includes('contract'))).toBe(true);
	});
	it('fails when a file it points at is not in the build', () => {
		expect(checkDiorRender(SELF_CONTAINED, () => false).some((p: string) => p.includes('texture-paper'))).toBe(true);
	});
	it('fails when it carries the Super Riso engine (textures loaded from the importing page)', () => {
		expect(checkDiorRender(SELF_CONTAINED + 'img.src=`/textures/superRiso/${n}.png`;').some((p: string) => p.includes('Super Riso'))).toBe(true);
	});
});

describe('build guard · service-worker precache', () => {
	// The precache of v3.26.87: 41 files, 4.29 MB, the 1.6 MB logo among them.
	const V3_26_87 = [
		{ url: 'assets/logo-symbol-B9CyHbmo.png', bytes: 1646620 },
		{ url: 'assets/index-DZI0PAck.js', bytes: 793820 },
		{ url: 'assets/browser-module-B5mTv6rN.js', bytes: 363090 },
		{ url: 'assets/paper-core-7XcTFClp.js', bytes: 212180 },
		{ url: 'welcome-illustrations/v1-15.png', bytes: 240000 },
		{ url: 'assets/rest.js', bytes: 1240000 },
	];
	it('fails on the v3.26.87 precache (1.6 MB image, 4.3 MB in all)', () => {
		const problems: string[] = checkPrecache(V3_26_87);
		expect(problems.some(p => p.includes('logo-symbol'))).toBe(true);
		expect(problems.some(p => p.includes('precache is'))).toBe(true);
	});
	it('fails on any video', () => {
		expect(checkPrecache([{ url: 'welcome-videos/9.mp4', bytes: 7330939 }]).some((p: string) => p.includes('video'))).toBe(true);
	});
	it('passes the v3.36.2 shape: small logo, app shell only, the main file under 750 KB', () => {
		expect(checkPrecache([{ url: 'assets/logo-symbol-ui-x.png', bytes: 79762 }, { url: 'assets/index-jArsVUnL.js', bytes: 709422 }, ...V3_26_87.slice(2, 5)])).toEqual([]);
	});
	it('fails on the main file of v3.36.1 (1 MB), and one byte over 750 KB', () => {
		expect(checkPrecache([{ url: 'assets/index-CPmjCn3s.js', bytes: 1048071 }]).some((p: string) => p.includes('1024 KB file (limit 750 KB)'))).toBe(true);
		expect(checkPrecache([{ url: 'assets/index-x.js', bytes: 768000 }])).toEqual([]);
		expect(checkPrecache([{ url: 'assets/index-x.js', bytes: 768001 }])).toHaveLength(1);
	});
	it('reads the Workbox manifest, and skips a sw.js without one (the kill-switch)', () => {
		expect(precacheUrls('e.precacheAndRoute([{url:"index.html",revision:"a"},{url:"assets/x.js",revision:null}],{})')).toEqual(['index.html', 'assets/x.js']);
		expect(precacheUrls('self.addEventListener("activate",()=>self.registration.unregister())')).toBeNull();
	});
});

// «Compartir → Diorame» (v3.31.45; a worker of its own since v3.31.50): a manifest that takes shared files needs the
// handler in both workers, or Android offers the app and the share ends in the host's error page.
describe('build guard · share target', () => {
	const MANIFEST = { share_target: { action: '/compartir/?compartido', method: 'POST', enctype: 'multipart/form-data', params: { files: [{ name: 'dior', accept: ['application/octet-stream'] }] } } };
	const BUILD: Record<string, string> = {
		'sw.js': 'importScripts("share-target.js");define(["./workbox-1"],function(e){e.precacheAndRoute([])});',
		'share-sw.js': "importScripts('/share-target.js');",
		'share-target.js': '(function(){})()',
	};
	const check = (files: Record<string, string>): string[] => checkShareTarget(MANIFEST, (rel: string) => files[rel] ?? null);
	const without = (name: string) => Object.fromEntries(Object.entries(BUILD).filter(([key]) => key !== name));
	it('passes when both workers import the script and the script is in the build', () => {
		expect(check(BUILD)).toEqual([]);
	});
	it('fails when either worker does not import it, or is not there', () => {
		for (const worker of ['sw.js', 'share-sw.js']) {
			expect(check({ ...BUILD, [worker]: 'importScripts("other.js")' })).toEqual([expect.stringContaining(`${worker} does not import`)]);
			expect(check(without(worker))).toEqual([expect.stringContaining(`there is no ${worker}`)]);
		}
	});
	it('fails when the script is not in the build', () => {
		expect(check(without('share-target.js'))).toEqual([expect.stringContaining('is not in the build')]);
	});
	it('asks nothing of a manifest without a share target', () => {
		expect(checkShareTarget({ name: 'Diorame' }, () => null)).toEqual([]);
	});
});

// The precached shell (v3.31.50, instead of the hand-made list of v3.31.47): a version that has not updated yet runs whole
// from its precache, and whatever it asks the network for was deleted by the last deploy. The build below has the shape of
// the real one, minified as Vite writes it.
describe('build guard · what the precached shell asks for', () => {
	const CHUNKS: Record<string, string> = {
		'index-D0GM4I7b.js': 'import{r as n}from"./react-Dp8UUQdH.js";const V=()=>k(()=>import("./DioramaViewer-u2.js"),__vite__mapDeps([0,1])),W=()=>import("./SendWindow-W1.js"),C=()=>import("./ConnectionTest-CU.js"),P=()=>import("./importPieces-Im.js"),I=()=>import("./NewInterface-Nw.js"),L=()=>import("./ViewerLook-Vk.js");new Worker(new URL("/assets/diorLoad.worker-CJ.js",import.meta.url));',
		'react-Dp8UUQdH.js': 'export{e as r}',
		// v3.39.0: what brings things into the drawing, in a chunk of its own; the readers of PSDs and SVGs are asked for from there.
		'importPieces-Im.js': 'const P=()=>import("./psdCompose-C9.js"),G=()=>import("./svgOpen-B2.js");new Worker(new URL("/assets/psdRead.worker-vz.js",import.meta.url),{type:"module"});new Worker(new URL("/assets/svgRead.worker-Qk.js",import.meta.url),{type:"module"});',
		'DioramaViewer-u2.js': 'import{t}from"./index-D0GM4I7b.js";import"./engine-Cz.js";import{S}from"./sendLazy-Lz.js";const T=()=>import("./TableHost-J5.js");',
		// v3.32.0: «Ponerlo en la mesa»; only its Android side, with three.js, is out.
		// v4.0.0: the new interface is everybody's, and precached; its help is for whoever opens it.
		'NewInterface-Nw.js': 'const H=()=>import("./Help-Hp.js");export{r as ready}',
		'Help-Hp.js': 'export{h}',
		// v3.76.0: and its look for the viewer.
		'ViewerLook-Vk.js': 'export{v}',
		'TableHost-J5.js': 'const A=()=>import("./arTable-Bz.js");',
		'arTable-Bz.js': 'import{t}from"./three-Dz.js";',
		'three-Dz.js': 'export{t}',
		// v3.31.57: the lazy parts of «Enviar al móvil» in a chunk of their own, shared with the window that sends.
		'sendLazy-Lz.js': 'const S=()=>import("./SendPanel-gh.js"),R=()=>import("./ReceiveDior-CM.js"),C=()=>import("./SendCard-Sc.js");export{S}',
		'SendWindow-W1.js': 'import{S}from"./sendLazy-Lz.js";',
		'SendCard-Sc.js': 'import{a}from"./TransferBar-V5.js";export{c}',
		'engine-Cz.js': 'export{e}',
		'SendPanel-gh.js': 'import{c}from"./SendCard-Sc.js";',
		'ReceiveDior-CM.js': 'import{a}from"./TransferBar-V5.js";import{j}from"./trystero-BS.js";',
		'TransferBar-V5.js': 'import{j}from"./trystero-BS.js";export{a}',
		'diorLoad.worker-CJ.js': 'self.onmessage=0',
		'trystero-BS.js': 'export{j}',
		'trystero-torrent-tJ.js': 'import{j}from"./trystero-BS.js";',
		'psdCompose-C9.js': 'export{c}',
		'psdRead.worker-vz.js': 'self.onmessage=0',
		'svgOpen-B2.js': 'export{o}',
		'svgRead.worker-Qk.js': 'self.onmessage=0',
		'ConnectionTest-CU.js': 'import{j}from"./trystero-torrent-tJ.js";',
	};
	const OUT = ['trystero-BS.js', 'trystero-torrent-tJ.js', 'psdCompose-C9.js', 'psdRead.worker-vz.js', 'svgOpen-B2.js', 'svgRead.worker-Qk.js', 'ConnectionTest-CU.js', 'arTable-Bz.js', 'three-Dz.js', 'Help-Hp.js'];
	const HTML = '<link rel="stylesheet" crossorigin href="/assets/index-E_x.css"><script type="module" crossorigin src="/assets/index-D0GM4I7b.js"></script><link rel="modulepreload" crossorigin href="/assets/react-Dp8UUQdH.js">';
	// The denylists as Workbox wrote them: v3.31.46, and v3.31.47. The word is also a cache's name further on.
	const DENY_3_31_46 = String.raw`/\/welcome-videos\//,/\/tour\/video\//`;
	const DENY = DENY_3_31_46 + ',/[?&]conexion(=|&|$)/';
	const check = ({ chunks = CHUNKS, out = OUT, deny = DENY, html = HTML, rest = ['index.html', 'assets/index-E_x.css'] }: { chunks?: Record<string, string>; out?: string[]; deny?: string; html?: string; rest?: string[] } = {}): string[] => {
		const urls = [...rest, ...Object.keys(chunks).filter(name => !out.includes(name)).map(name => 'assets/' + name)];
		const swText = `e.precacheAndRoute([${urls.map(url => `{url:"${url}",revision:null}`)}],{}),e.registerRoute(new e.NavigationRoute(e.createHandlerBoundToURL("/index.html"),{denylist:[${deny}]})),e.registerRoute(/x/,new e.CacheFirst({cacheName:"conexion"}),"GET")`;
		return checkShell({ html, chunks, urls: precacheUrls(swText), swText });
	};
	it('passes the build as it is', () => {
		expect(check()).toEqual([]);
	});
	it('fails on a static import out of the precache that nobody tells', () => {
		expect(check({ out: [...OUT, 'engine-Cz.js'] })).toEqual([expect.stringMatching(/DioramaViewer-u2\.js \(precached\) imports engine-Cz\.js, which is out of the precache/)]);
	});
	it('fails on an import() out of the precache that is in neither list', () => {
		expect(check({ out: [...OUT, 'DioramaViewer-u2.js'] })).toEqual([expect.stringMatching(/index-D0GM4I7b\.js \(precached\) asks for DioramaViewer-u2\.js/)]);
	});
	it('fails on a worker out of the precache', () => {
		expect(check({ out: [...OUT, 'diorLoad.worker-CJ.js'] })).toEqual([expect.stringMatching(/starts the worker diorLoad\.worker-CJ\.js/)]);
	});
	it('fails when the app needs it to start, also if its failure is told somewhere else', () => {
		const chunks = { ...CHUNKS, 'index-D0GM4I7b.js': CHUNKS['index-D0GM4I7b.js'] + 'import{j}from"./trystero-BS.js";' };
		expect(check({ chunks })).toContainEqual(expect.stringContaining('trystero-BS.js is needed to start the app'));
	});
	it('fails when a part that does not tell it brings it along', () => {
		const chunks = { ...CHUNKS, 'engine-Cz.js': 'import{a}from"./TransferBar-V5.js";' };
		expect(check({ chunks })).toEqual([expect.stringContaining('DioramaViewer-u2.js brings trystero-BS.js')]);
	});
	it('fails on what v3.31.46 served: the chunk of ?conexion out of the precache, its page on the shell', () => {
		expect(check({ deny: DENY_3_31_46 })).toEqual([expect.stringContaining('navigateFallbackDenylist')]);
	});
	it('fails when a chunk of the lists is no longer in the build, or an import is not', () => {
		const { 'psdCompose-C9.js': _, ...chunks } = CHUNKS;
		expect(check({ chunks })).toEqual([expect.stringMatching(/asks for psdCompose-C9\.js, which is not in the build/), expect.stringContaining('is stale')]);
	});
	it('fails when index.html names no script: it would be checking nothing', () => {
		expect(check({ html: '<p>' })).toEqual([expect.stringContaining('names no script')]);
	});
	it('fails when a told chunk is asked for by someone who does not tell it, or is imported outright', () => {
		const also = (name: string, code: string) => check({ chunks: { ...CHUNKS, [name]: CHUNKS[name] + code } });
		expect(also('engine-Cz.js', 'import("./psdCompose-C9.js")')).toEqual([expect.stringContaining('engine-Cz.js (precached) asks for psdCompose-C9.js')]);
		expect(also('engine-Cz.js', 'import{c}from"./psdCompose-C9.js";')).toEqual([expect.stringContaining('engine-Cz.js (precached) imports psdCompose-C9.js')]);
		expect(also('engine-Cz.js', 'new Worker(new URL("/assets/psdRead.worker-vz.js",import.meta.url))')).toEqual([expect.stringContaining('starts the worker psdRead.worker-vz.js')]);
		expect(also('engine-Cz.js', 'import("./ConnectionTest-CU.js")')).toEqual([expect.stringContaining('asks for ConnectionTest-CU.js')]);
		expect(also('index-D0GM4I7b.js', 'import("./SendPanel-gh.js")')).toEqual([expect.stringContaining('index-D0GM4I7b.js asks for SendPanel-gh.js')]);
		// v3.31.57: the window that sends goes through sendLazy; asking for the card outright is not told anywhere.
		expect(also('SendWindow-W1.js', 'import("./SendCard-Sc.js")')).toEqual([expect.stringContaining('SendWindow-W1.js asks for SendCard-Sc.js')]);
		expect(also('SendWindow-W1.js', 'import{c}from"./SendCard-Sc.js";')).toContainEqual(expect.stringContaining('SendWindow-W1.js brings trystero-BS.js'));
	});
	it('fails when the page or its styles are out of the precache, and sees a chunk whatever its name', () => {
		expect(check({ rest: ['assets/index-E_x.css'] })).toEqual([expect.stringContaining('index.html is out of the precache')]);
		expect(check({ rest: ['index.html'] })).toEqual([expect.stringContaining('index-E_x.css is out of the precache')]);
		const chunks = { ...CHUNKS, 'engine-Cz.js': 'import"./a@b-1.js";', 'a@b-1.js': '' };
		expect(check({ chunks, out: [...OUT, 'a@b-1.js'] })).toEqual([expect.stringContaining('imports a@b-1.js')]);
	});
	it('every import() and worker of a source that says it tells the failure is caught where it is asked', () => {
		const source = (file: string) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
		expect([...new Set((OUT_OF_CACHE as { told: string }[]).map(o => o.told))].sort()).toEqual(['src/components/strata/newui/help/door.tsx', 'src/components/strata/send/sendLazy.tsx', 'src/components/strata/table/TableHost.tsx', 'src/utils/psdImport.ts', 'src/utils/svgImport.ts']);
		const lazy = source('src/components/strata/send/sendLazy.tsx');
		expect(lazy.match(/import\('[^']+'\)/g)).toHaveLength(3);
		expect(lazy.match(/import\('[^']+'\)\.catch\(/g)).toHaveLength(3);
		const help = source('src/components/strata/newui/help/door.tsx');
		expect(help.match(/import\('[^']+'\)/g)).toEqual(["import('./Help')"]);
		expect(help.match(/withPiece\(piece, t, /g)).toHaveLength(1);
		expect(help.match(/piece\.ask\(\)\.then\(/g)).toHaveLength(2);
		expect(help.match(/\}\)\.catch\(\(\) => \{ \/\* Nobody asked for it/g)).toHaveLength(1);
		expect(help.match(/bringLetter\(strata, shapes\)\)\.catch\(\(\) => \{/g)).toHaveLength(1);
	});
	it('the two pieces of the new interface, precached, are caught all the same where they are asked: the first visit has no precache yet', () => {
		const source = (file: string) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
		const fresh = source('src/components/strata/newInterfaceLazy.tsx');
		expect(fresh.match(/import\('[^']+'\)/g)).toEqual(["import('./newui/NewInterface')"]);
		expect(fresh.match(/piece\.ask\(\)\.catch\(\(\) => setStandIn\(true\)\)/g)).toHaveLength(1);
		expect(fresh.match(/withPiece\(piece, t, /g)).toHaveLength(1);
		const look = source('src/components/strata/viewer/look.ts');
		expect(look.match(/import\('[^']+'\)(?!\.)/g)).toHaveLength(2);
		expect(look.match(/^const piece = .*import\('\.\.\/newui\/viewer\/ViewerLook'\)/gm)).toHaveLength(1);
		expect(look.match(/\.ask\(\)/g)).toHaveLength(1);
		expect(look.match(/piece!\.ask\(\)\.catch\(\(\) => \{\}\)/g)).toHaveLength(1);
	});
	it('TableHost and the readers of PSDs and SVGs catch theirs', () => {
		const source = (file: string) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
		const table = source('src/components/strata/table/TableHost.tsx');
		expect(table.match(/import\('[^']+'\)/g)).toEqual(["import('./arTable')"]);
		expect(table.match(/import\('[^']+'\)\.catch\(\(\) => \{ throw new Error\('unavailable'\); \}\)/g)).toHaveLength(1);
		const psd = source('src/utils/psdImport.ts');
		expect(psd.match(/await loadReader\(\)/g)).toHaveLength(2);
		expect(psd.match(/try \{[^}]*await loadReader\(\);[^}]*\} catch \{ return \{ kind: 'unavailable' \}; \}/g)).toHaveLength(2);
		expect(psd.match(/inWorker\(file, structureOnly\)\.catch\(/g)).toHaveLength(1);
		const svg = source('src/utils/svgImport.ts');
		expect(svg.match(/await loadReader\(\)/g)).toHaveLength(1);
		expect(svg.match(/try \{[^}]*await loadReader\(\);[^}]*\} catch \{ return \{ kind: 'unavailable' \}; \}/g)).toHaveLength(1);
		expect(svg.match(/inWorker\(file, options\)\.catch\(/g)).toHaveLength(1);
	});
});

describe('build guard · the new version can take over', () => {
	const SW = 'define(["./workbox-1"],function(e){"use strict";importScripts("share-target.js"),self.addEventListener("message",e=>{e.data&&"SKIP_WAITING"===e.data.type&&self.skipWaiting()}),e.precacheAndRoute([])});';
	it('passes what Workbox writes with registerType: prompt', () => {
		expect(checkTakeover(SW)).toEqual([]);
	});
	it('fails when the worker does not answer', () => {
		expect(checkTakeover(SW.replace('self.skipWaiting()', '0'))).toHaveLength(1);
		expect(checkTakeover(SW.replace('SKIP_WAITING', 'OTHER'))).toHaveLength(1);
	});
});
