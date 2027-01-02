// node tools/icono-lechuza/relevo.mjs, once: done in v4.0.0. It stays to tell what it changed; run again, it stops before writing anything.
// Puts the icons of `listo/` in `public/`, names them in index.html and the manifest, and turns the purple of the installed app to paper.
// To put in the icons of another `hacer.mjs`, copy them by hand. The loose owls (`lechuza*`) are for the landing: they do not go in the app.
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const from = new URL('listo/', import.meta.url), root = new URL('../../', import.meta.url);
const PURPLE = '#511d65', PAPER = '#f7f5f0';

/** Each text has to be there once: a file that changed meanwhile stops it before anything is written. */
function changed(file, swaps) {
	const text = readFileSync(new URL(file, root), 'utf8'), eol = text.includes('\r\n') ? '\r\n' : '\n';
	const out = swaps.reduce((all, [was, is]) => {
		if (all.split(was).length !== 2) throw new Error(`${file}: «${was}» is not there once`);
		return all.replace(was, is);
	}, text.replaceAll('\r\n', '\n'));
	return () => writeFileSync(new URL(file, root), out.replaceAll('\n', eol));
}
const icon = (type, sizes, href) => `<link rel="icon" type="image/${type}" sizes="${sizes}" href="${href}" />`;
const maskable = side => `{\n\t\t\t"src": "/pwa/icon-${side}-maskable.png",\n\t\t\t"sizes": "${side}x${side}",\n\t\t\t"type": "image/png",\n\t\t\t"purpose": "maskable"\n\t\t}`;
const writes = [
	changed('index.html', [
		['<link rel="icon" type="image/png" href="favicon.png" />', [icon('png', '16x16', '/favicon-16.png'), icon('png', '32x32', '/favicon-32.png'), icon('png', '48x48', '/favicon.png'), icon('svg+xml', 'any', '/favicon.svg')].join('\n      ')],
		[`<meta name="theme-color" content="${PURPLE}" />`, `<meta name="theme-color" content="${PAPER}" />`],
	]),
	changed('public/manifest.webmanifest', [
		[`"theme_color": "${PURPLE}"`, `"theme_color": "${PAPER}"`],
		[`"background_color": "${PURPLE}"`, `"background_color": "${PAPER}"`],
		[maskable(512), `${maskable(192)},\n\t\t${maskable(512)}`],
	]),
];
for (const write of writes) write();
for (const name of readdirSync(from).filter(n => !n.startsWith('lechuza'))) {
	const folder = name.startsWith('dior-file') ? 'icons/' : name.startsWith('icon-') ? 'pwa/' : '';
	copyFileSync(new URL(name, from), new URL(`public/${folder}${name}`, root));
}
