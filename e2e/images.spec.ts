import { writePsdBuffer } from 'ag-psd';
import { test, expect, type App } from './app';

// Importing pictures and PSDs, picked, dropped and pasted: what is being drawn meanwhile is kept, and nothing is left out in silence.
type Given = { name: string; mimeType: string; buffer: Buffer };

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const photo: Given = { name: 'foto.png', mimeType: 'image/png', buffer: PNG };
const drawing: Given = { name: 'dibujo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g><path fill="#1d3557" d="M0 0h40v40H0z"/></g><g><path fill="#e63946" d="M50 50h40v40H50z"/></g></svg>') };
const note: Given = { name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') };
const square = (name: string, left: number) => ({ name, left, top: 10, imageData: { width: 20, height: 20, data: new Uint8ClampedArray(20 * 20 * 4).fill(255) } });
const layered: Given = { name: 'capas.psd', mimeType: 'image/vnd.adobe.photoshop', buffer: writePsdBuffer({ width: 100, height: 100, children: [square('abajo', 10), square('arriba', 60)] }) };

const toast = (app: App, text: string | RegExp) => expect(app.page.locator('[data-sonner-toast]').filter({ hasText: text }).first()).toBeVisible();

const pick = async (app: App, files: Given[]) => {
	const chooser = app.page.waitForEvent('filechooser');
	await app.button('Importar imagen o SVG').click();
	await (await chooser).setFiles(files);
};
/** The event the browser sends when files are dropped on the window, or pasted. */
const send = (app: App, kind: 'drop' | 'paste', files: Given[]) => app.page.evaluate(([kind, files]) => {
	const data = new DataTransfer();
	for (const f of files) data.items.add(new File([Uint8Array.from(atob(f.bytes), c => c.charCodeAt(0))], f.name, { type: f.type }));
	const how = { bubbles: true, cancelable: true };
	document.body.dispatchEvent(kind === 'drop' ? new DragEvent('drop', { dataTransfer: data, ...how }) : new ClipboardEvent('paste', { clipboardData: data, ...how }));
}, [kind, files.map(f => ({ name: f.name, type: f.mimeType, bytes: f.buffer.toString('base64') }))] as const);
const drop = (app: App, files: Given[]) => send(app, 'drop', files);
const paste = (app: App, files: Given[]) => send(app, 'paste', files);

for (const [what, bring, file, came] of [
	['a picture', pick, photo, 1], ['a PSD', pick, layered, 2],
	['a pasted picture', paste, { ...photo, name: 'image.png' }, 1], ['a pasted PSD', paste, layered, 2],
] as const) test(`a stroke begun while ${what} is read is not lost`, async ({ app }) => {
	let read = () => {};
	const held = new Promise<void>(resolve => { read = resolve; });
	await app.page.route(/assets\/imageImport-/, async route => { await held; await route.continue(); });
	await app.startDrawing();
	const asked = app.page.waitForRequest(/assets\/imageImport-/);
	await bring(app, [file]);
	await asked;
	const { mouse } = app.page;
	await mouse.move(120, 200);
	await mouse.down();
	await mouse.move(180, 230, { steps: 5 });
	read();
	await app.page.waitForTimeout(1500);
	await mouse.move(300, 290, { steps: 10 });
	await mouse.up();
	await expect(app.page.getByText(`${came + 1}/${came + 1}`, { exact: true })).toBeVisible();
	const { shapes } = await app.save('trazo');
	expect(shapes.filter(s => s.type === 'image')).toHaveLength(came);
	const strokes = shapes.filter(s => s.type !== 'image');
	expect(strokes).toHaveLength(1);
	const xs = (strokes[0].points as { x: number }[]).map(p => p.x);
	expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(150); // whole: from where it began to where it ended
});

for (const [how, bring, layers] of [['picked', pick, 5], ['dropped', drop, 5], ['pasted', paste, 4]] as const)
	test(`files of different kinds ${how} together: all come in, and the one that cannot is told`, async ({ app }) => {
		await app.startDrawing();
		await bring(app, [photo, layered, note, drawing]);
		await toast(app, /No todo ha entrado.*nota\.txt/s);
		// The SVG (a layer each group; pasted, whole on one), the two layers of the PSD and the picture.
		await expect(app.page.getByText(`${layers}/${layers}`, { exact: true })).toBeVisible();
		const { shapes, totalLayers } = await app.save('mezcla');
		expect(totalLayers).toBe(layers);
		expect(shapes.filter(s => s.type === 'image')).toHaveLength(3);
		expect(shapes.filter(s => s.type !== 'image')).toHaveLength(2);
	});

test('what does not fit is told by name: a picture dropped along with a PSD that takes the last layers', async ({ app }) => {
	await app.startDrawing();
	for (let n = 1; n <= 4; n++) {
		await drop(app, [layered]);
		await expect(app.page.getByText(`${n * 2}/${n * 2}`, { exact: true })).toBeVisible();
	}
	await drop(app, [photo, layered]);
	await toast(app, /no cupieron: 1.*foto\.png/s);
	expect((await app.save('lleno')).totalLayers).toBe(10);
});
