// The safety copy of a heavy drawing, written in blocks (src/utils/autosave.ts), cut short at every point it can be: what is
// recovered is always the drawing from before or the one from after, whole. In Chromium, and in WebKit where it is installed.
import type { BrowserContext, Page } from '@playwright/test';
import { diorText } from '../src/utils/diorFile';
import type { App } from './app';
import { drawing, ENGINES, expect, kept, letGo, openIn, recover, test } from './heavy';

type Cut = { after: number; seen: number; gone: boolean; safe: number; round: number };
/** From the request number `after` on, nothing else reaches the database: what was not closed is undone, as when the browser dies. */
const cutting = (after: number) => {
	const cut: Cut = { after, seen: 0, gone: false, safe: 0, round: 0 };
	Object.assign(window, { __cut: cut });
	// The waits before a write, five times shorter: this opens the app a few dozen times.
	const later = window.setTimeout;
	window.setTimeout = ((run: () => void, ms = 0, ...rest: unknown[]) => later(run, ms >= 400 && ms <= 1500 ? ms / 5 : ms, ...rest)) as typeof setTimeout;
	const dies = (transaction: IDBTransaction) => {
		if (!cut.gone && ++cut.seen <= cut.after) return false;
		cut.gone = true;
		try { transaction.abort(); } catch { /* closed before */ }
		return true;
	};
	const { put, delete: erase } = IDBObjectStore.prototype, { commit } = IDBTransaction.prototype;
	IDBObjectStore.prototype.put = function (value, key) {
		if (dies(this.transaction)) throw new DOMException('gone', 'AbortError');
		const { round } = cut;
		if (/^diorame-(copy|heavy):/.test(String(key))) this.transaction.addEventListener('complete', () => { if (round === cut.round) cut.safe++; });
		return put.call(this, value, key);
	};
	IDBObjectStore.prototype.delete = function (key) {
		if (dies(this.transaction)) throw new DOMException('gone', 'AbortError');
		return erase.call(this, key);
	};
	IDBTransaction.prototype.commit = function () { if (!dies(this)) commit.call(this); };
};
const NEVER = 1e9;
const cutOf = (page: Page) => page.evaluate(() => (window as unknown as { __cut: Cut }).__cut);
/** What comes now is told apart from what was being written; from here on, cut after so many. */
const mark = (page: Page, after?: number) => page.evaluate(after => {
	const { __cut } = window as unknown as { __cut: Cut };
	Object.assign(__cut, { safe: 0, round: __cut.round + 1 }, after !== undefined && { after, seen: 0 });
}, after);
/** Until what came after `mark` is in the copy, or the cut was before. */
const written = (page: Page) => page.waitForFunction(() => { const { gone, safe } = (window as unknown as { __cut: Cut }).__cut; return safe > 0 || gone; }, null, { polling: 50 });

async function openToCut(context: BrowserContext, after = NEVER): Promise<App> {
	const app = await openIn(context);
	await app.page.addInitScript(cutting, after);
	return app;
}

const stroke = (app: App) => app.stroke([500, 650], [800, 670]);
const CHANGES: Record<string, { from: object; /** A change made and written before the one that is cut. Without it, the cut may come from the moment the page opens. */ first?: (app: App) => Promise<void>; change: (app: App) => Promise<void> }> = {
	'the first stroke, with every block to be stored': { from: drawing(26), change: stroke },
	'a stroke more': { from: drawing(26), first: stroke, change: app => app.stroke([500, 700], [800, 720]) },
	'a layer moved, with its shapes in every block': { from: drawing(26), first: stroke, change: async app => { await app.page.keyboard.press('m'); await app.stroke([650, 420], [700, 440]); } },
	'the stroke that makes it heavy': { from: drawing(11, 899), change: stroke },
	'light again': { from: drawing(11, 899), first: stroke, change: app => app.page.keyboard.press('Control+z') },
};
const AT_ONCE = 3;
/** On a computer this busy the write alone may wait 10 s for the blocks (AHEAD_PATIENCE_MS). */
const SLOW = 40_000;

for (const engine of ENGINES) {
	test.describe(engine, () => {
		test.use({ engine });
		test.beforeEach(() => { test.setTimeout(360_000); });

		for (const [name, { from, first, change }] of Object.entries(CHANGES)) test(`cut at every point: ${name}`, async ({ browserOf, options }) => {
			// What a closed tab leaves, before the change.
			const start = await browserOf.newContext(options), app = await openToCut(start);
			await app.open();
			await app.openFile('pesado.dior', from);
			await app.stroke([500, 600], [800, 620]);
			await app.page.keyboard.press('Control+z');
			await written(app.page);
			await app.page.close();
			const storageState = await start.storageState({ indexedDB: true });
			await start.close();

			const seen: string[] = [];
			const cutAfter = async (after: number) => {
				const context = await browserOf.newContext({ ...options, storageState }), app = await openToCut(context, first ? NEVER : after);
				let before = await kept(context);
				await recover(app);
				if (first) {
					const opened = JSON.stringify(before.shapes);
					await mark(app.page);
					await first(app);
					// Not just any write: on a busy computer, the one of opening the drawing may still be on its way.
					await expect.poll(async () => JSON.stringify((await kept(context)).shapes) !== opened, { timeout: SLOW }).toBe(true);
					// The clean-up that comes after a write is not the next one's.
					await app.page.waitForTimeout(200);
					before = await kept(context);
				}
				await mark(app.page, first && after);
				await change(app);
				// Until the change is in the copy: picking a tool is written too, and would pass for it.
				const was = JSON.stringify(before.shapes);
				await expect.poll(async () => (await cutOf(app.page)).gone || JSON.stringify((await kept(context)).shapes) !== was, { timeout: SLOW }).toBe(true);
				await app.page.waitForTimeout(100);
				const { gone } = await cutOf(app.page);
				await app.page.close();
				const now = await kept(context);
				const same = JSON.stringify(now.shapes) === was;
				seen.push(`${after}: ${gone ? 'cut' : 'to the end'}, ${same ? 'before' : 'after'}, ${now.shapes.length} shapes in ${now.blocks} blocks`);
				if (!same) {
					// The change, whole: what it did not touch is where it was.
					const each = new Map(before.shapes.map(s => [s.id, JSON.stringify(s)]));
					const touched = now.shapes.filter(s => each.get(s.id) !== JSON.stringify(s)), lost = before.shapes.filter(s => !now.shapes.some(n => n.id === s.id));
					if (change === CHANGES['light again'].change) expect([touched.length, lost.length]).toEqual([0, 1]);
					else if (/moved/.test(name)) expect([new Set(touched.map(s => s.zIndex)).size, touched.length, lost.length]).toEqual([1, before.shapes.filter(s => s.zIndex === touched[0].zIndex).length, 0]);
					else expect([touched.length, lost.length, now.shapes.at(-1)!.id]).toEqual([1, 0, touched[0].id]);
				}
				// And the app brings back that same drawing: its file is the one the copy gives, which keeps more decimals.
				await letGo(context);
				const back = await openIn(context);
				await recover(back);
				expect((await back.save()).shapes).toEqual(JSON.parse(diorText({ shapes: now.shapes } as unknown as Parameters<typeof diorText>[0])).shapes);
				expect([...app.errors, ...back.errors]).toEqual([]);
				await context.close();
				return { gone, same };
			};
			let ends: { gone: boolean; same: boolean }[] = [];
			for (let n = 0; !ends.some(e => !e.gone); n += AT_ONCE) ends = ends.concat(await Promise.all(Array.from({ length: AT_ONCE }, (_, i) => cutAfter(n + i))));
			test.info().annotations.push(...seen.map(description => ({ type: 'cut after', description })));
			expect(ends.filter(e => !e.gone).every(e => !e.same), 'left alone, the change is in the copy').toBe(true);
			expect(ends.filter(e => e.gone && e.same).length, 'and cut, the one before').toBeGreaterThan(3);
		});
	});
}
