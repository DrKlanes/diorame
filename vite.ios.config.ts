import { defineConfig, normalizePath, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'path';
import web from './vite.config';

// The iPad app's build (docs/ipad-app.md): `npm run build:ios` (mode `ios`) and `npm run build:ios-test` (mode
// `ios-test`, with the self-test the simulator runs). Same sources as the web, into build-ios/, which Capacitor copies
// into the app. What differs from vite.config.ts:
//  - no PWA plugin: no service worker, no precache, no update toast (the files are inside the app);
//  - the platform seam takes its native side (src/platform/native/) in place of the web's;
//  - the web-only files of public/ are left out;
//  - nothing here is read by the web build, the tests or dior-render.js: vite.config.ts stays as it is.
const WEB_ONLY = ['CNAME', 'share-sw.js', 'share-target.js', 'compartir', 'manifest.webmanifest'];

const withoutWebOnlyFiles = (outDir: string): Plugin => ({
	name: 'diorame-ios-without-web-only-files',
	apply: 'build',
	transformIndexHtml: html => html.replace(/^\s*<link rel="manifest"[^>]*>\s*\n/m, '\n'),
	closeBundle() {
		for (const name of WEB_ONLY) fs.rmSync(path.resolve(__dirname, outDir, name), { recursive: true, force: true });
	},
});

// Mode `ios-test` only: the self-test of tools/ios/selftest/ rides in the page. The first script runs before anything
// of the app and leaves it as a person who has already seen the tour would find it, in English (the test finds the
// controls by their English text), with the FX panel folded and the video at 1280 px. The app's sources know nothing of it.
const SELFTEST_SEED = `<script>try { var s = localStorage; s.setItem('diorame-language', 'en'); s.setItem('diorame-tour-seen', 'true'); s.setItem('diorame-onboarding-seen', 'true'); s.setItem('diorame-layers-tooltip-seen', 'true'); s.setItem('diorame-fx-expanded', 'false'); s.setItem('diorame-video-prefs', '{"long":1280}'); } catch (_) { /* no storage */ }</script>`;

const withSelfTest = (): Plugin => ({
	name: 'diorame-ios-self-test',
	apply: 'build',
	transformIndexHtml: {
		order: 'pre',
		handler: html => html
			.replace('</head>', `  ${SELFTEST_SEED}\n    </head>`)
			.replace('<script type="module" src="/src/main.tsx">', '<script type="module" src="/tools/ios/selftest/main.ts"></script>\n      <script type="module" src="/src/main.tsx">'),
	},
});

// The app's side of the platform seam (src/platform/): what platform/index.ts and platform/updates.ts take from
// platform/web/ comes from the file of the same name in platform/native/ instead.
const PLATFORM_DIR = normalizePath(path.resolve(__dirname, 'src/platform'));

const withNativePlatform = (): Plugin => ({
	name: 'diorame-ios-native-platform',
	enforce: 'pre',
	resolveId(source, importer) {
		if (!importer || !source.startsWith('./web/') || path.posix.dirname(normalizePath(importer.split('?')[0])) !== PLATFORM_DIR) return null;
		return this.resolve(`./native/${source.slice('./web/'.length)}`, importer, { skipSelf: true });
	},
});

const OUT_DIR = 'build-ios';

export default defineConfig(({ mode }) => ({
	plugins: [withNativePlatform(), react(), tailwindcss(), withoutWebOnlyFiles(OUT_DIR), ...(mode === 'ios-test' ? [withSelfTest()] : [])],
	resolve: web.resolve,
	build: {
		target: 'esnext',
		outDir: OUT_DIR,
		rollupOptions: web.build?.rollupOptions,
	},
}));
