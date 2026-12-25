// «Recorrido»: where the video of Narrativa offers its whole tour, and what the menu says of it. The bundled Chromium has no
// H.264 encoder, so the page is told what it can encode; the video itself, docs/viaje-narrativa.md.
import { readFileSync } from 'node:fs';
import { test, expect, type App } from './app';

const example = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));
const withLayers = (...layers: number[]) => ({
	...example, locked3DLayers: [0], cinematicType: 'storytelling', cinematicSpeed: 1,
	shapes: example.shapes.filter((s: { zIndex: number }) => layers.includes(Math.round(-s.zIndex / 150))),
});

async function openVideo(app: App, content: object, { encoder = true, prefs = {} } = {}) {
	await app.page.addInitScript(({ encoder, prefs }) => {
		if (!localStorage.getItem('diorame-video-prefs')) localStorage.setItem('diorame-video-prefs', JSON.stringify(prefs));
		Object.assign(window, { VideoEncoder: { isConfigSupported: async (config: object) => ({ supported: encoder, config }) } });
	}, { encoder, prefs });
	await app.open();
	await app.openFile('viaje.dior', content);
	await app.button('Cine').click();
	await showVideo(app);
}
async function showVideo(app: App) {
	await app.button('Exportar').click();
	await app.page.getByText('Vídeo', { exact: true }).first().click();
}
const choice = (app: App, name: string) => app.page.getByText(name, { exact: true });

test('Narrativa offers its whole tour first, with its seconds and without «Desde»', async ({ app }) => {
	await openVideo(app, withLayers(0, 2, 3));
	await expect(choice(app, 'Recorrido')).toBeVisible();
	await expect(app.page.getByText(/MP4 · 30 fps · 13,3 s/)).toBeVisible();
	await expect(choice(app, 'Ahora')).toBeHidden();

	await choice(app, '15 s').click();
	await expect(app.page.getByText(/MP4 · 30 fps · 15 s/)).toBeVisible();
	await expect(choice(app, 'Ahora')).toBeVisible();
});

test('another camera has no «Recorrido» and keeps the seconds it remembered', async ({ app }) => {
	await openVideo(app, withLayers(0, 2, 3), { prefs: { duration: 15 } });
	await expect(app.page.getByText(/13,3 s/)).toBeVisible();
	await app.page.keyboard.press('Escape');
	await app.button('Arco').click();
	await showVideo(app);
	await expect(app.page.getByText(/MP4 · 30 fps · 15 s/)).toBeVisible();
	await expect(choice(app, 'Recorrido')).toBeHidden();
	await expect(choice(app, 'Ahora')).toBeVisible();
});

test('with a single stop there is no tour to offer', async ({ app }) => {
	await openVideo(app, withLayers(0, 3));
	await expect(app.page.getByText(/MP4 · 30 fps · 5 s/)).toBeVisible();
	await expect(choice(app, 'Recorrido')).toBeHidden();
});

test('a hidden layer is not a stop: the tour gets shorter when it is hidden', async ({ app }) => {
	await openVideo(app, { ...withLayers(0, 2, 3, 4), hiddenLayers: [4] });
	await expect(app.page.getByText(/MP4 · 30 fps · 13,3 s/)).toBeVisible();
});

test('without an H.264 encoder the live recording has no «Recorrido»', async ({ app }) => {
	await openVideo(app, withLayers(0, 2, 3), { encoder: false });
	await expect(app.page.getByText('5 s', { exact: true })).toBeVisible();
	await expect(app.page.getByText(/MP4 · 30 fps/)).toBeHidden();
	await expect(choice(app, 'Recorrido')).toBeHidden();
});

test('a tour that weighs a lot says so before the export', async ({ app }) => {
	await openVideo(app, { ...withLayers(0, 2, 3, 4, 5, 6), cinematicSpeed: 0.1 }, { prefs: { long: 1920, fps: 60 } });
	await expect(app.page.getByText(/^Vídeo pesado \(hasta [\d.]+ MB\)/)).toBeVisible();
	await choice(app, '30 s').click();
	await expect(app.page.getByText(/^Vídeo pesado/)).toBeHidden();
});
