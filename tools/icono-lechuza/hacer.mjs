// The icon of the owl, from `lechuza.svg` (the owl of the logo, without the name): node tools/icono-lechuza/hacer.mjs
// Writes `listo/`. Nothing of the app uses it yet: the day the new interface takes over, those files go to `public/`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const here = new URL('.', import.meta.url), out = new URL('listo/', here);
mkdirSync(out, { recursive: true });
const PAPER = '#f7f5f0', W = 180, H = 283;
const owl = readFileSync(new URL('lechuza.svg', here), 'utf8').replace(/\r\n/g, '\n');
const inner = owl.slice(owl.indexOf('>') + 1, owl.lastIndexOf('</svg>')).trim();
/** Under some 48 px its cloth and its shadow would come undone: the same drawing, with less of it fading. */
const solid = inner.replace('offset=".59" stop-color="#233b3d" stop-opacity=".6"', 'offset=".62" stop-color="#233b3d" stop-opacity=".88"')
	.replace('offset="1" stop-color="#233b3d" stop-opacity="0"/>\n\t\t</linear', 'offset="1" stop-color="#233b3d" stop-opacity=".5"/>\n\t\t</linear')
	.replace('offset=".26"', 'offset=".55"');
if (solid === inner || !solid.includes('".5"/>')) throw new Error('lechuza.svg is not as expected');

/** `tall`: how much of the side the owl takes. `paper`: 'none', 'full' (the system cuts it) or 'round'. */
function icon({ tall, paper, small = false }) {
	const h = 512 * tall, k = h / H, x = (512 - W * k) / 2, y = (512 - h) / 2;
	const under = paper === 'none' ? '' : `<rect width="512" height="512"${paper === 'round' ? ' rx="112"' : ''} fill="${PAPER}"/>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${under}<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(4)})">${small ? solid : inner}</g></svg>\n`;
}
const LOOSE = { tall: .96, paper: 'none' }, LOOSE_SMALL = { ...LOOSE, tall: 1, small: true }, TAB = { tall: .875, paper: 'round', small: true };
const APP = { tall: .72, paper: 'round' }, APPLE = { tall: .7, paper: 'full' };
/** Inside the circle that any mask leaves (80 % of the side), corners of the owl included. */
const MASK = { tall: .64, paper: 'full' };
const svgs = { 'lechuza.svg': LOOSE, 'lechuza-pequena.svg': LOOSE_SMALL, 'favicon.svg': TAB };
const pngs = [
	['lechuza-512.png', 512, LOOSE], ['lechuza-1024.png', 1024, LOOSE],
	['lechuza-16.png', 16, LOOSE_SMALL], ['lechuza-32.png', 32, LOOSE_SMALL], ['lechuza-48.png', 48, LOOSE_SMALL],
	['favicon-16.png', 16, TAB], ['favicon-32.png', 32, TAB], ['favicon.png', 48, TAB],
	['apple-touch-icon.png', 180, APPLE], ['icon-192.png', 192, APP], ['icon-512.png', 512, APP],
	['icon-192-maskable.png', 192, MASK], ['icon-512-maskable.png', 512, MASK],
];
for (const [name, how] of Object.entries(svgs)) writeFileSync(new URL(name, out), icon(how));
const browser = await chromium.launch(), page = await browser.newPage();
for (const [name, side, how] of pngs) {
	await page.setViewportSize({ width: side, height: side });
	await page.setContent(`<style>body{margin:0}svg{display:block;width:${side}px;height:${side}px}</style>${icon(how)}`);
	writeFileSync(new URL(name, out), await page.screenshot({ omitBackground: how.paper !== 'full' }));
}
await browser.close();
