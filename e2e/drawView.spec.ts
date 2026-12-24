import { test, expect, type App } from './app';

// The view of Dibujar is the artist's: zoom and position come back from Cine exactly as they were left, whatever was
// moved in Cine or Cine needed to show its own Formato frame. Read as a person would notice it: two strokes made at the same place of the
// screen, one before Cine and one after, must be the same stroke in the drawing.
const mark = (app: App) => app.stroke([600, 380], [760, 440]);

async function chooseFrame(app: App, ratio: string) {
	await app.button('Formato').click();
	await app.page.getByRole('radio', { name: ratio, exact: true }).click();
	await app.page.keyboard.press('Escape');
}

/** Cine's canvas is its frame: whole on the screen, or the camera would be framing out of sight. */
async function frameIsWhole(app: App) {
	const { width, height } = app.page.viewportSize()!;
	await expect.poll(async () => {
		const box = (await app.page.locator('[data-drawing-canvas]').boundingBox())!;
		return box.width < width && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;
	}).toBe(true);
}

for (const [device, viewport] of Object.entries({ 'a desktop': { width: 1366, height: 900 }, 'an iPad': { width: 1180, height: 820 } })) {
	test.describe(`on ${device}`, () => {
		test.use({ viewport });

		test('Dibujar comes back from Cine with the zoom and the position it was left with', async ({ app }) => {
			await app.startDrawing();
			const trip = async (inCine: () => Promise<void>) => {
				await mark(app);
				await app.button('Cine').click();
				await inCine();
				await app.button('Dibujar').click();
				await app.canvasInReach();
				await mark(app);
			};
			await app.button('Cine').click();
			await chooseFrame(app, '4:5');
			await app.button('Dibujar').click();
			await app.canvasInReach();

			// Close on a detail, off centre: Cine's frame is no longer whole on the screen.
			await app.page.mouse.move(420, 300);
			for (let i = 0; i < 7; i++) {
				await app.page.mouse.wheel(0, -100);
				await app.page.waitForTimeout(50);
			}

			const middleDrag = async () => {
				await app.page.mouse.move(620, 400);
				await app.page.mouse.down({ button: 'middle' });
				await app.page.mouse.move(700, 460, { steps: 6 });
				await app.page.mouse.up({ button: 'middle' });
			};
			await trip(async () => {
				await app.button('Arco').click();
				await frameIsWhole(app);
				await middleDrag();
			});
			await trip(async () => {
				await app.button('Libre').click();
				await frameIsWhole(app);
			});
			// Plana has a camera of its own inside the frame: moved, it moves nothing in Dibujar.
			await trip(async () => {
				await app.button(/^Plana/).click();
				await frameIsWhole(app);
				await app.stroke([600, 380], [660, 420]);
				await app.page.mouse.wheel(0, 100);
				await app.page.waitForTimeout(100);
			});
			await trip(async () => {
				await frameIsWhole(app);
				await app.button('Arco').click();
				await frameIsWhole(app);
			});
			// The frame taken away in Cine, and a visit without one.
			await trip(async () => {
				await frameIsWhole(app);
				await chooseFrame(app, 'Libre');
			});
			await trip(middleDrag);
			// Plana without a frame: it opens on what Dibujar showed, and once moved it is Cine's own, found again next time.
			const flat = async () => {
				await app.button(/^Plana/).click();
				await app.page.waitForTimeout(400);
				return app.page.locator('[data-drawing-canvas]').evaluate((c: HTMLCanvasElement) => c.toDataURL());
			};
			let moved = '';
			await trip(async () => {
				const opened = await flat();
				await app.stroke([600, 380], [660, 420]);
				await app.page.mouse.wheel(0, 100);
				moved = await flat();
				expect(moved).not.toBe(opened);
			});
			await app.button('Deshacer').click();
			await app.button('Cine').click();
			expect(await flat()).toBe(moved);
			await app.button('Dibujar').click();
			await app.canvasInReach();
			await mark(app);

			const { shapes } = await app.save('vista') as unknown as { shapes: { points: { x: number; y: number }[] }[] };
			expect(shapes).toHaveLength(14);
			const [first, ...rest] = shapes.map(s => [s.points[0], s.points[s.points.length - 1]]);
			for (const stroke of rest) for (const i of [0, 1]) {
				expect(stroke[i].x).toBeCloseTo(first[i].x, 3);
				expect(stroke[i].y).toBeCloseTo(first[i].y, 3);
			}
		});
	});
}

test('a tablet turned in Cine keeps the whole frame on the screen, and turned back finds it where it was', async ({ app }) => {
	const landscape = { width: 1180, height: 820 }, upright = { width: 820, height: 1180 };
	await app.page.setViewportSize(landscape);
	await app.startDrawing();
	await mark(app);
	await app.button('Cine').click();
	await chooseFrame(app, '16:9');
	const place = () => app.page.locator('[data-drawing-canvas]').boundingBox();
	for (const preset of ['Arco', /^Plana/]) {
		await app.button(preset).click();
		await frameIsWhole(app);
		const before = await place();
		await app.page.setViewportSize(upright);
		await frameIsWhole(app);
		await app.page.setViewportSize(landscape);
		await expect.poll(place).toEqual(before);
	}
});

test('a picture dropped in Cine is where Dibujar was looking', async ({ app }) => {
	await app.startDrawing();
	await mark(app);
	await app.button('Cine').click();
	await app.button(/^Plana/).click();
	for (let i = 0; i < 3; i++) await app.stroke([300, 200], [1000, 700]);
	await app.button('Arco').click();
	await app.page.evaluate(async () => {
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = 200;
		canvas.getContext('2d')!.fillRect(20, 20, 160, 160);
		const png = await new Promise<Blob | null>(done => canvas.toBlob(done));
		const dataTransfer = new DataTransfer();
		dataTransfer.items.add(new File([png!], 'dado.png', { type: 'image/png' }));
		for (const type of ['dragenter', 'dragover', 'drop']) document.elementFromPoint(600, 400)!.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
	});
	await app.button('Dibujar').click();
	const pictures = async () => {
		const { shapes } = await app.save() as unknown as { shapes: { type?: string; points: { x: number; y: number }[] }[] };
		return shapes.filter(s => s.type === 'image').map(s => [(s.points[0].x + s.points[2].x) / 2, (s.points[0].y + s.points[2].y) / 2]);
	};
	await app.save('imagen');
	await expect.poll(pictures).toEqual([[0, 0]]);
});
