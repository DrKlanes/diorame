// A logo pasted from a vector app goes back to it with the nodes it had (docs/nodos-originales.md).
import { test as base, expect, contentOf, type App } from './app';

const test = base.extend({
	context: async ({ context }, use) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await use(context);
	},
});
// An O with its hole, an A with a counter told by evenodd, and a rounded rectangle: 8, 11 and 8 nodes.
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120">
	<path fill="#1d3557" d="M60,8c28.7,0,52,23.3,52,52s-23.3,52-52,52S8,88.7,8,60,31.3,8,60,8ZM60,40c-11,0-20,9-20,20s9,20,20,20,20-9,20-20-9-20-20-20Z"/>
	<path fill="#e63946" fill-rule="evenodd" d="M170,5l-45,110h24l7,-22h28l7,22h24l-35,-110zM175,37l10,38h-20z"/>
	<rect fill="#457b9d" x="220" y="20" width="70" height="80" rx="14"/></svg>`;
const NODES = [4, 4, 8, 3, 8];

const toast = (app: App, text: string | RegExp) => expect(app.page.locator('[data-sonner-toast]').filter({ hasText: text }).first()).toBeVisible();
const layers = (app: App, text: string | RegExp) => expect(app.page.getByText(text, { exact: true })).toBeVisible();
const press = (app: App, key: string) => app.page.keyboard.press(key);

/** Nodes of each outline of an SVG, read from its path data: every step that goes on to another place, and where it starts. */
const nodesOf = (svg: string) => [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].flatMap(([, d]) => d.split('M').slice(1).map(outline => {
	const ends = [...('L' + outline).matchAll(/([LCQ])([^LCQZ]*)/g)].map(([, , c]) => c.trim().split(/[ ,]+/).map(Number).slice(-2));
	const [first, last] = [ends[0], ends[ends.length - 1]];
	return ends.length - (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01 ? 1 : 0);
}));
const copied = async (app: App) => {
	await app.page.evaluate(() => navigator.clipboard.writeText('nada'));
	await press(app, 'Control+c');
	const text = () => app.page.evaluate(async () => (await (await navigator.clipboard.read())[0].getType('text/plain')).text());
	await toast(app, 'Capa copiada');
	await expect.poll(async () => (await text().catch(() => '')).includes('<path')).toBe(true);
	return nodesOf(await text());
};
const exportedSvg = async (app: App) => {
	const download = app.page.waitForEvent('download');
	await press(app, 'Control+e');
	return (await contentOf(await download)).toString('utf8');
};
const exported = async (app: App) => nodesOf(await exportedSvg(app));
async function pasteLogo(app: App) {
	await app.page.evaluate(svg => navigator.clipboard.writeText(svg), LOGO);
	await press(app, 'Control+v');
	await toast(app, 'SVG importado');
	await expect.poll(() => app.colours()).toBeGreaterThan(2);
}

test('pasted, copied and exported, a logo has the nodes it came with: moved, mirrored, duplicated, merged and undone', async ({ app }) => {
	await app.startDrawing();
	await pasteLogo(app);
	expect(await copied(app)).toEqual(NODES);
	expect(await exported(app)).toEqual(NODES);

	await app.button('Mover').click();
	await app.stroke([560, 450], [640, 520]);
	await app.button('Voltear horizontal').click();
	expect(await copied(app)).toEqual(NODES);
	await app.button('Duplicar capa').click();
	await layers(app, '2/2');
	await app.stroke([640, 520], [600, 380]);
	expect(await copied(app)).toEqual(NODES);
	await app.button('Acoplar con la capa de abajo').click();
	await layers(app, '1/1');
	expect(await exported(app)).toEqual([...NODES, ...NODES]);
	await press(app, 'Control+z');
	await layers(app, /^[12]\/2$/);
	expect(await exported(app)).toEqual([...NODES, ...NODES]);
});

test('it keeps them in another tab, in the file and in the safety copy', async ({ app }) => {
	await app.startDrawing();
	await pasteLogo(app);
	await copied(app);
	const other = await app.tab();
	await other.startDrawing();
	await press(other, 'Control+v');
	await expect.poll(() => other.colours()).toBeGreaterThan(2);
	expect(await exported(other)).toEqual(NODES);
	const file = await other.save('logo');
	await other.page.reload();
	await other.openFile('logo.dior', file);
	expect(await exported(other)).toEqual(NODES);
	await other.page.close();

	await app.page.bringToFront();
	await app.page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	expect(await exported(app)).toEqual(NODES);
});

test('erased, what the eraser touches goes out as it is seen, and the rest with its nodes; undone, all of it', async ({ app }) => {
	await app.startDrawing();
	await pasteLogo(app);
	await press(app, 'e');
	const { mouse } = app.page;
	await mouse.move(400, 420);
	await mouse.down();
	for (const [x, y] of [[640, 420], [640, 480], [400, 480], [400, 424]]) await mouse.move(x, y, { steps: 8 });
	await mouse.up();
	const paths = (await exportedSvg(app)).match(/<path[^>]+>/g)!;
	expect(paths).toHaveLength(3);
	// Cut in two through its hole: no curve is where the file had it.
	expect(paths[0].match(/[a-zA-Z]-?[\d.]+/g)!.length).toBeGreaterThan(30);
	expect(nodesOf(paths.slice(1).join(''))).toEqual(NODES.slice(2));
	await press(app, 'Control+z');
	expect(await exported(app)).toEqual(NODES);
});
