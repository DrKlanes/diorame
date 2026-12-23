import { test, expect } from './app';

test('a drawing is saved, and opens again in a new visit as it was', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.stroke([500, 500], [800, 470]);
	const saved = await app.save('mi dibujo');
	expect(saved.projectName).toBe('mi dibujo');
	expect(saved.shapes).toHaveLength(2);

	await app.open();
	await app.openFile('mi dibujo.dior', saved);
	await expect.poll(() => app.colours()).toBeGreaterThan(1);
	expect((await app.save()).shapes).toEqual(saved.shapes);
});

test('undo takes the last stroke away and redo brings it back', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.stroke([500, 500], [800, 470]);
	await app.button('Deshacer').click();
	expect((await app.save('deshacer')).shapes).toHaveLength(1);
	await app.button('Rehacer').click();
	expect((await app.save()).shapes).toHaveLength(2);
});

test('each layer keeps its own strokes', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Añadir capa').click();
	await app.stroke([500, 500], [800, 470]);
	const saved = await app.save('capas');
	expect(saved.totalLayers).toBe(2);
	expect(new Set(saved.shapes.map(s => s.zIndex)).size).toBe(2);
});
