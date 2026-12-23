import { test, expect, contentOf, lookAt } from './app';

test('the example scene plays in Cine: the camera moves on its own', async ({ app }) => {
	await app.open();
	await app.button('Cargar escena de ejemplo').click();
	await expect(app.button('Cargar escena de ejemplo')).toBeHidden({ timeout: 20_000 });
	await app.button('Cine').click();
	await expect.poll(() => app.colours()).toBeGreaterThan(4);
	const before = await app.canvas.screenshot();
	await expect.poll(async () => (await app.canvas.screenshot()).equals(before), { timeout: 15_000 }).toBe(false);
});

test('the PNG of a drawing has the drawing in it', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Exportar').click();
	await app.page.getByText('Captura', { exact: true }).click();
	const download = app.page.waitForEvent('download');
	await app.page.getByText('Exportar PNG').click();
	const png = await contentOf(await download);
	expect((await lookAt(app.page, png)).colours).toBeGreaterThan(1);
});

// Real touches, as an iPad sends them: the canvas gets the pointer events and the touch events of every finger.
test.describe('with two fingers', () => {
	test.use({ hasTouch: true });

	test('in a Cine preset a pinch and the wheel move the distance of the camera, and two fingers never frame', async ({ app }) => {
		// Long: about 30 s on the CI machine, and half as much again when it is a slow one.
		test.setTimeout(90_000);
		await app.open();
		await app.button('Cargar escena de ejemplo').click();
		await expect(app.button('Cargar escena de ejemplo')).toBeHidden({ timeout: 20_000 });
		await app.button('Cine').click();
		await app.button('Arco').click();
		const slider = app.page.getByRole('slider', { name: 'Distancia de la cámara' });
		const distance = () => slider.evaluate((el: HTMLInputElement) => Number(el.value));
		const centre = app.button('Centrar vista');
		const cdp = await app.page.context().newCDPSession(app.page);
		type Finger = { x: number; y: number; id: number };
		const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
		// Two fingers at the same height, `half` to each side of a centre that may travel.
		const fingers = (half: number, dx = 0, dy = 0): Finger[] => [{ x: 660 - half + dx, y: 430 + dy, id: 1 }, { x: 660 + half + dx, y: 430 + dy, id: 2 }];
		const pinch = async (from: number, to: number) => {
			await touch('touchStart', [fingers(from)[0]]);
			await touch('touchStart', fingers(from));
			for (let i = 1; i <= 10; i++) {
				await touch('touchMove', fingers(from + (to - from) * i / 10));
				await app.page.waitForTimeout(20);
			}
		};
		const start = await distance();

		// Fingers apart, their centre still: closer. The slider goes with it.
		await pinch(75, 150);
		const closer = await distance();
		expect(closer).toBeGreaterThan(start + 500);

		// Lifting one finger moves nothing, and neither does the one that stays.
		await touch('touchEnd', [fingers(150)[1]]);
		for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: 510 + i * 30, y: 430 + i * 10, id: 1 }]);
		await touch('touchEnd', []);
		expect(await distance()).toBe(closer);

		// Fingers together: farther.
		await pinch(150, 75);
		await touch('touchEnd', []);
		expect(await distance()).toBeLessThan(closer - 500);

		// Two fingers travelling together, their distance kept: nothing.
		const held = await distance();
		await touch('touchStart', [fingers(100)[0]]);
		await touch('touchStart', fingers(100));
		for (let i = 1; i <= 12; i++) await touch('touchMove', fingers(100, i * 14, i * 9));
		await touch('touchEnd', []);
		expect(await distance()).toBe(held);

		// Two fingers twice in a row are not a double tap: the framing stays as it was. Sent back to back, well inside
		// the 300 ms of a double tap.
		await expect(centre).toHaveAttribute('aria-disabled', 'true');
		const two = fingers(60);
		await Promise.all([touch('touchStart', [two[0]]), touch('touchStart', two), touch('touchEnd', []), touch('touchStart', [two[0]]), touch('touchStart', two), touch('touchEnd', [])]);
		// Nor a pinch followed at once by one finger.
		await Promise.all([touch('touchStart', [two[0]]), touch('touchStart', two), touch('touchMove', fingers(90)), touch('touchEnd', []), touch('touchStart', [two[0]]), touch('touchEnd', [])]);
		await app.page.waitForTimeout(400);
		await expect(centre).toHaveAttribute('aria-disabled', 'true');

		// One finger twice still frames.
		await Promise.all([touch('touchStart', [two[0]]), touch('touchEnd', []), touch('touchStart', [two[0]]), touch('touchEnd', [])]);
		await expect(centre).not.toHaveAttribute('aria-disabled', 'true');

		// The wheel: up is closer, down is farther.
		const before = await distance();
		await app.page.mouse.move(660, 430);
		await app.page.mouse.wheel(0, -100);
		await expect.poll(distance).toBeGreaterThan(before);
		await app.page.mouse.wheel(0, 100);
		await app.page.mouse.wheel(0, 100);
		await expect.poll(distance).toBeLessThan(before);
	});

	test('Narrativa frames by itself: the distance is dimmed and neither a pinch nor the wheel moves it', async ({ app }) => {
		await app.open();
		await app.button('Cargar escena de ejemplo').click();
		await expect(app.button('Cargar escena de ejemplo')).toBeHidden({ timeout: 20_000 });
		await app.button('Cine').click();
		await app.button('Narrativa').click();
		const slider = app.page.getByRole('slider', { name: 'Distancia de la cámara' });
		const distance = () => slider.evaluate((el: HTMLInputElement) => Number(el.value));
		await expect(slider).toHaveCSS('pointer-events', 'none');
		await expect(app.page.getByRole('slider', { name: 'Distancia focal' })).not.toHaveCSS('pointer-events', 'none');
		const start = await distance();
		const cdp = await app.page.context().newCDPSession(app.page);
		const at = (half: number) => [{ x: 660 - half, y: 430, id: 1 }, { x: 660 + half, y: 430, id: 2 }];
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(75) });
		for (let i = 1; i <= 10; i++) {
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(75 + i * 8) });
			await app.page.waitForTimeout(20);
		}
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		await app.page.mouse.move(660, 430);
		await app.page.mouse.wheel(0, -100);
		await app.page.waitForTimeout(300);
		expect(await distance()).toBe(start);

		// Back in another preset it is live again.
		await app.button('Arco').click();
		await expect(slider).not.toHaveCSS('pointer-events', 'none');
	});
});
