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
test.describe('with fingers', () => {
	test.use({ hasTouch: true });

	test('in a Cine preset a pinch and the wheel move the distance of the camera, and taps frame nothing', async ({ app }) => {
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

		// Lifting one finger leaves the distance where it was, and the one that stays does not move it: it drags the framing.
		await touch('touchEnd', [fingers(150)[1]]);
		for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: 510 + i * 30, y: 430 + i * 10, id: 1 }]);
		await touch('touchEnd', []);
		expect(await distance()).toBe(closer);

		// Fingers together: farther.
		await pinch(150, 75);
		await touch('touchEnd', []);
		expect(await distance()).toBeLessThan(closer - 500);

		// Two fingers travelling together, their distance kept: the distance stays (they drag the framing, below).
		const held = await distance();
		await touch('touchStart', [fingers(100)[0]]);
		await touch('touchStart', fingers(100));
		for (let i = 1; i <= 12; i++) await touch('touchMove', fingers(100, i * 14, i * 9));
		await touch('touchEnd', []);
		expect(await distance()).toBe(held);

		// Taps frame nothing in a preset. Two fingers twice in a row, sent back to back, well inside the 300 ms of a
		// double tap: the framing stays as it was.
		await centre.click();
		await expect(centre).toHaveAttribute('aria-disabled', 'true');
		const two = fingers(60);
		await Promise.all([touch('touchStart', [two[0]]), touch('touchStart', two), touch('touchEnd', []), touch('touchStart', [two[0]]), touch('touchStart', two), touch('touchEnd', [])]);
		// Nor a pinch followed at once by one finger.
		await Promise.all([touch('touchStart', [two[0]]), touch('touchStart', two), touch('touchMove', fingers(90)), touch('touchEnd', []), touch('touchStart', [two[0]]), touch('touchEnd', [])]);
		await app.page.waitForTimeout(400);
		await expect(centre).toHaveAttribute('aria-disabled', 'true');

		// Nor one finger twice: the double tap frames in Libre alone.
		await Promise.all([touch('touchStart', [two[0]]), touch('touchEnd', []), touch('touchStart', [two[0]]), touch('touchEnd', [])]);
		await app.page.waitForTimeout(400);
		await expect(centre).toHaveAttribute('aria-disabled', 'true');

		// The wheel: up is closer, down is farther.
		const before = await distance();
		await app.page.mouse.move(660, 430);
		await app.page.mouse.wheel(0, -100);
		await expect.poll(distance).toBeGreaterThan(before);
		await app.page.mouse.wheel(0, 100);
		await app.page.mouse.wheel(0, 100);
		await expect.poll(distance).toBeLessThan(before);
	});

	test('dragging in a Cine preset moves the framing, with one finger and with two, and «Centrar vista» takes it back', async ({ app }) => {
		await app.startDrawing();
		await app.stroke([450, 300], [850, 520]);
		await app.stroke([450, 520], [850, 300]);
		await app.button('Cine').click();
		await app.button('Arco').click();
		const centre = app.button('Centrar vista');
		const distance = () => app.page.getByRole('slider', { name: 'Distancia de la cámara' }).evaluate((el: HTMLInputElement) => Number(el.value));
		const cdp = await app.page.context().newCDPSession(app.page);
		type Finger = { x: number; y: number; id: number };
		const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
		// `fingers` from a point, `dx` to the right and `dy` down, in steps.
		const drag = async (from: Finger[], dx: number, dy: number, steps = 12) => {
			await touch('touchStart', [from[0]]);
			if (from.length > 1) await touch('touchStart', from);
			for (let i = 1; i <= steps; i++) {
				await touch('touchMove', from.map(f => ({ ...f, x: f.x + dx * i / steps, y: f.y + dy * i / steps })));
				await app.page.waitForTimeout(20);
			}
			await touch('touchEnd', []);
		};
		const start = await distance();
		await expect(centre).toHaveAttribute('aria-disabled', 'true');

		// A tap that trembles is not a drag.
		await drag([{ x: 650, y: 410, id: 1 }], 5, 3, 3);
		await app.page.waitForTimeout(400);
		await expect(centre).toHaveAttribute('aria-disabled', 'true');

		// One finger to the right and a little down: the drawing goes with it, so the camera goes left and up. It is the
		// drawing's framing: saved with it. The distance is not touched.
		await drag([{ x: 650, y: 410, id: 1 }], 220, 60);
		await expect(centre).not.toHaveAttribute('aria-disabled', 'true');
		const one = await app.save('encuadre');
		expect(one.pointOfInterest!.x).toBeLessThan(-100);
		expect(one.pointOfInterest!.y).toBeLessThan(-20);
		expect(one.pointOfInterest!.y).toBeGreaterThan(one.pointOfInterest!.x / 2);
		expect(one.viewZoomOffset).toBe(start);

		// «Centrar vista» takes it all back.
		await centre.click();
		await expect(centre).toHaveAttribute('aria-disabled', 'true');
		expect((await app.save()).pointOfInterest).toBeNull();

		// Two fingers travelling together drag it too, the other way this time, and their distance kept moves no camera.
		await drag([{ x: 560, y: 410, id: 1 }, { x: 740, y: 410, id: 2 }], -220, 0);
		await expect(centre).not.toHaveAttribute('aria-disabled', 'true');
		const two = await app.save();
		expect(two.pointOfInterest!.x).toBeGreaterThan(100);
		expect(Math.abs(two.pointOfInterest!.y)).toBeLessThan(20);
		expect(two.viewZoomOffset).toBe(start);

		// A drag and, at once, a tap: the framing is the drag's.
		await centre.click();
		await drag([{ x: 650, y: 410, id: 1 }], 60, 0, 4);
		await Promise.all([touch('touchStart', [{ x: 710, y: 410, id: 1 }]), touch('touchEnd', [])]);
		await app.page.waitForTimeout(400);
		const dragged = (await app.save()).pointOfInterest!;
		expect(dragged.x).toBeLessThan(-20);
		expect(Math.abs(dragged.y)).toBeLessThan(5);

		// A double tap frames nothing in a preset. In Libre it still does, and back in the preset the drag goes on from
		// that point, at its depth.
		await centre.click();
		const doubleTap = () => Promise.all([touch('touchStart', [{ x: 760, y: 470, id: 1 }]), touch('touchEnd', []), touch('touchStart', [{ x: 760, y: 470, id: 1 }]), touch('touchEnd', [])]);
		await doubleTap();
		await app.page.waitForTimeout(400);
		await expect(centre).toHaveAttribute('aria-disabled', 'true');
		await app.button('Libre').click();
		await doubleTap();
		await expect(centre).not.toHaveAttribute('aria-disabled', 'true');
		const tapped = (await app.save()).pointOfInterest!;
		expect(tapped.x).toBeGreaterThan(30);
		await app.button('Arco').click();
		await drag([{ x: 650, y: 410, id: 1 }], 0, 120);
		const fine = (await app.save()).pointOfInterest!;
		expect(fine.y).toBeLessThan(tapped.y - 50);
		expect(fine.x).toBeCloseTo(tapped.x, 0);
		expect(fine.z).toBe(tapped.z);

		// Opened again, the drawing comes back framed as it was left.
		await app.page.reload();
		await app.openFile('encuadre.dior', one);
		await app.button('Cine').click();
		await expect(centre).not.toHaveAttribute('aria-disabled', 'true');
		expect((await app.save()).pointOfInterest).toEqual(one.pointOfInterest);
	});

	test('in Libre a pinch and the wheel go the way they go everywhere: fingers apart and wheel up bring the camera closer', async ({ app }) => {
		await app.open();
		await app.button('Cargar escena de ejemplo').click();
		await expect(app.button('Cargar escena de ejemplo')).toBeHidden({ timeout: 20_000 });
		await app.button('Cine').click();
		await app.button('Libre').click();
		const distance = () => app.page.getByRole('slider', { name: 'Distancia de la cámara' }).evaluate((el: HTMLInputElement) => Number(el.value));
		const cdp = await app.page.context().newCDPSession(app.page);
		const at = (half: number) => [{ x: 660 - half, y: 430, id: 1 }, { x: 660 + half, y: 430, id: 2 }];
		const pinch = async (from: number, to: number) => {
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) });
			for (let i = 1; i <= 10; i++) {
				await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(from + (to - from) * i / 10) });
				await app.page.waitForTimeout(20);
			}
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		};
		const start = await distance();
		await pinch(100, 115);
		const closer = await distance();
		expect(closer).toBeGreaterThan(start + 300);
		await pinch(115, 100);
		expect(await distance()).toBeLessThan(closer - 300);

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
