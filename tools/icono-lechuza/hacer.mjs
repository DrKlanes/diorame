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

/** `tall`: how much of the side the owl takes. `paper`: 'none', 'full' (the system cuts it) or 'round'. `right`, `down`: off the centre, in sides. */
function icon({ tall, paper, small = false, right = 0, down = 0 }) {
	const h = 512 * tall, k = h / H, x = (512 - W * k) / 2 + 512 * right, y = (512 - h) / 2 + 512 * down;
	const under = paper === 'none' ? '' : `<rect width="512" height="512"${paper === 'round' ? ' rx="112"' : ''} fill="${PAPER}"/>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${under}<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(4)})">${small ? solid : inner}</g></svg>\n`;
}
const LOOSE = { tall: .96, paper: 'none' }, LOOSE_SMALL = { ...LOOSE, tall: 1, small: true }, TAB = { tall: .875, paper: 'round', small: true };
// Centred by eye: its left side fades and the right one is solid, so measured in the middle it looks to the right.
const APP = { tall: .82, paper: 'round', right: -.022 }, APPLE = { ...APP, paper: 'full' };
/** As large as it can be inside the circle that any mask leaves (80 % of the side), the end of its shadow included. */
const MASK = { tall: .72, paper: 'full', right: -.012, down: -.005 };

/** The icon of a `.dior` file: the sheet with its corner folded, as today's (tools/dior-file-icon), with the owl and a band of its ink. */
function dior(side) {
	const small = side <= 48, band = small ? 830 : 790, h = small ? 650 : 600, k = h / H;
	const sheet = 'M210 40H654L854 240V944a40 40 0 0 1-40 40H210a40 40 0 0 1-40-40V80a40 40 0 0 1 40-40z';
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><clipPath id="s"><path d="${sheet}"/></clipPath>
<path d="${sheet}" fill="#000" opacity=".35" transform="translate(0 14)" style="filter:blur(14px)"/><path d="${sheet}" fill="${PAPER}" stroke="#bdb8ad" stroke-width="8"/>
<g clip-path="url(#s)"><path d="M160 ${band}h704v204H160z" fill="#233b3d"/></g><path d="M654 40V240H854z" fill="#e2dfd6" stroke="#bdb8ad" stroke-width="7" stroke-linejoin="round"/>
<g transform="translate(${512 - W * k / 2 - (small ? 62 : 45)} ${small ? 130 : 135}) scale(${k})">${small ? solid : inner}</g>
${small ? '' : `<text x="512" y="${(band + 984) / 2 + 40}" text-anchor="middle" font-family="Parkinsans" font-weight="700" font-size="118" letter-spacing="4" fill="${PAPER}">.DIOR</text>`}</svg>`;
}
const svgs = { 'lechuza.svg': LOOSE, 'lechuza-pequena.svg': LOOSE_SMALL, 'favicon.svg': TAB };
const pngs = [
	['lechuza-512.png', 512, LOOSE], ['lechuza-1024.png', 1024, LOOSE],
	['lechuza-16.png', 16, LOOSE_SMALL], ['lechuza-32.png', 32, LOOSE_SMALL], ['lechuza-48.png', 48, LOOSE_SMALL],
	['favicon-16.png', 16, TAB], ['favicon-32.png', 32, TAB], ['favicon.png', 48, TAB],
	['apple-touch-icon.png', 180, APPLE], ['icon-192.png', 192, APP], ['icon-512.png', 512, APP],
	['icon-192-maskable.png', 192, MASK], ['icon-512-maskable.png', 512, MASK],
	...[16, 32, 48, 256].map(side => [`dior-file-${side}.png`, side, { file: side }]),
];
const font = readFileSync(new URL('../../node_modules/@fontsource-variable/parkinsans/files/parkinsans-latin-wght-normal.woff2', here)).toString('base64');
for (const [name, how] of Object.entries(svgs)) writeFileSync(new URL(name, out), icon(how));
const browser = await chromium.launch(), page = await browser.newPage();
for (const [name, side, how] of pngs) {
	await page.setViewportSize({ width: side, height: side });
	await page.setContent(`<style>@font-face{font-family:Parkinsans;font-weight:300 800;src:url(data:font/woff2;base64,${font})}body{margin:0}body>svg{display:block;width:${side}px;height:${side}px}</style>${how.file ? dior(how.file) : icon(how)}`);
	await page.evaluate(() => document.fonts.ready);
	writeFileSync(new URL(name, out), await page.screenshot({ omitBackground: how.paper !== 'full' }));
}
await browser.close();
