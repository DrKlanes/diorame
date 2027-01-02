import { test, expect, contentOf, interfaceBefore, lookAt } from './app';

test('the lens of Cine reaches 600 mm, the camera backs off as far as it asks, and the file brings both back', async ({ app }) => {
	await app.open();
	await app.example();
	await app.button('Cine').click();
	await app.button('Arco').click();
	const lens = app.page.getByRole('slider', { name: 'Distancia focal' });
	const distance = app.page.getByRole('slider', { name: 'Distancia de la cámara' });

	await expect(distance).toHaveAttribute('min', '-5000');
	await lens.press('End');
	await expect(lens).toHaveAttribute('aria-valuetext', 'Distancia focal 600 mm');
	await expect(distance).toHaveAttribute('min', '-10000');
	await distance.press('Home');
	await expect.poll(async () => Number(await distance.inputValue())).toBeLessThan(-9900);
	expect(await app.colours()).toBeGreaterThan(4);

	const saved = await app.save() as unknown as { focalLength: number; viewZoomOffset: number };
	expect(saved.focalLength).toBe(9600);
	expect(saved.viewZoomOffset).toBeLessThan(-9900);

	// The picture that leaves the app has the scene in it.
	await app.takeTo('capture');
	await app.page.getByRole('radio', { name: 'Resolución de pantalla' }).click();
	const download = app.page.waitForEvent('download');
	await app.write.click();
	expect((await lookAt(app.page, await contentOf(await download))).colours).toBeGreaterThan(20);

	// A new visit opens it with the same lens, and a shorter one brings the camera back inside its travel.
	await app.open();
	await app.openFile('tele.dior', saved);
	if (await app.button('Cine').isVisible()) await app.button('Cine').click();
	await expect(lens).toHaveAttribute('aria-valuetext', 'Distancia focal 600 mm');
	await expect.poll(async () => Number(await distance.inputValue())).toBeLessThan(-9900);
	await lens.press('Home');
	await expect(lens).toHaveAttribute('aria-valuetext', 'Distancia focal 24 mm');
	expect(Number(await distance.inputValue())).toBe(-5000);
	await lens.press('ArrowRight');
	await expect(lens).toHaveAttribute('aria-valuetext', 'Distancia focal 25 mm');

	// Back to the long one, the camera is where it had been put.
	await lens.press('End');
	await expect.poll(async () => Number(await distance.inputValue())).toBeLessThan(-9900);
});

test('the lens a new drawing opens with can be found again after moving it', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([600, 380], [760, 440]);
	await app.button('Cine').click();
	const lens = app.page.getByRole('slider', { name: 'Distancia focal' });
	await expect(lens).toHaveAttribute('aria-valuetext', 'Distancia focal 240 mm');
	await lens.press('ArrowLeft');
	await expect(lens).not.toHaveAttribute('aria-valuetext', 'Distancia focal 240 mm');
	await lens.press('ArrowRight');
	await expect(lens).toHaveAttribute('aria-valuetext', 'Distancia focal 240 mm');
});

test('in Plana the lens does nothing until Fog gives it something to do, and it is the same one for every camera', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Añadir capa').click();
	await app.stroke([520, 450], [820, 480]);
	await app.button('Cine').click();
	await app.button(/^Plana/).click();
	const slider = (name: string) => app.page.getByRole('slider', { name }), lens = slider('Distancia focal'), fog = app.page.locator('[data-fx=fog]');
	const picture = () => app.canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
	await expect(lens).toBeDisabled();
	await fog.press('Enter');
	await expect(lens).toBeEnabled();
	for (const name of ['Distancia de la cámara', 'Separación entre capas']) await expect(slider(name), name).toBeDisabled();
	const before = await lens.inputValue(), wide = await picture();
	await lens.press('End');
	await expect.poll(picture).not.toBe(wide);
	const chosen = await lens.inputValue();
	expect(chosen).not.toBe(before);
	await app.button('Arco').click();
	expect(await lens.inputValue()).toBe(chosen);
	await app.button(/^Plana/).click();
	await fog.press('Enter');
	await expect(lens).toBeDisabled();
	expect(await lens.inputValue()).toBe(chosen);
});

test('in the interface before, in Plana the lens is off and says why, until Distortion, Fog or DoF gives it something to do', async ({ app }) => {
	await interfaceBefore(app.page);
	await app.page.addInitScript(() => localStorage.setItem('diorame-fx-expanded', 'true'));
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Añadir capa').click();
	await app.stroke([520, 450], [820, 480]);
	await app.button('Cine').click();
	await app.button(/^Plana/).click();
	const why = 'Activa Distorsión, Niebla o DoF';
	const slider = (name: string) => app.page.getByRole('slider', { name });
	const lens = slider('Distancia focal');
	const press = async (of = lens, at = 0.8) => {
		const box = (await of.boundingBox())!;
		await app.page.mouse.click(box.x + box.width * at, box.y + box.height / 2);
	};
	const picture = () => app.canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());

	// Off: the mouse reads why, a finger is told in a toast, and the lens does not move.
	const before = await lens.inputValue();
	const at = (await lens.boundingBox())!;
	await app.page.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 3 });
	await expect(app.page.getByRole('tooltip')).toContainText(why);
	await lens.evaluate(el => {
		const { x, y, width, height } = el.getBoundingClientRect(), at = { clientX: x + width / 2, clientY: y + height / 2 };
		document.elementFromPoint(at.clientX, at.clientY)!.dispatchEvent(new PointerEvent('pointerup', { ...at, pointerType: 'touch', bubbles: true }));
	});
	await expect(app.page.locator('[data-sonner-toast]').filter({ hasText: why })).toBeVisible();
	await press();
	expect(await lens.inputValue()).toBe(before);

	// On with Fog: it takes the pointer, says nothing and the picture changes. The other two stay off.
	await app.button('Niebla').click();
	const wide = await picture();
	await press();
	await expect.poll(() => lens.inputValue()).not.toBe(before);
	await expect.poll(picture).not.toBe(wide);
	for (const name of ['Distancia de la cámara', 'Separación entre capas']) {
		const was = await slider(name).inputValue();
		await press(slider(name), 0.2);
		expect(await slider(name).inputValue(), name).toBe(was);
	}

	// The same lens for every camera, and with the FX off it is off again.
	const chosen = await lens.inputValue();
	await app.button('Arco').click();
	expect(await lens.inputValue()).toBe(chosen);
	await app.button(/^Plana/).click();
	await app.page.getByTitle('Activar/desactivar todos los FX').first().click();
	await press(lens, 0.3);
	expect(await lens.inputValue()).toBe(chosen);
});
