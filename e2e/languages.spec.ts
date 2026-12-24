// Each language in a file of its own (i18n/dictionary.ts, v3.36.2): what is on screen is always in the language of the app,
// never a key and never the other one, however the files arrive.
import type { Page } from '@playwright/test';
import { en } from '../src/i18n/dictionaries/en';
import { es } from '../src/i18n/dictionaries/es';
import { expect, test } from './app';

const ES = /\/assets\/es-[^/]+\.js$/, EN = /\/assets\/en-[^/]+\.js$/;

/** Everything the page has had written on it since it opened, one entry per text. */
async function watchTexts(page: Page) {
	await page.addInitScript(() => {
		const seen = new Set<string>();
		Object.assign(window, { seenTexts: seen });
		new MutationObserver(() => {
			if (!document.body) return;
			const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
			while (walker.nextNode()) if (!walker.currentNode.parentElement?.closest('script, style')) seen.add(walker.currentNode.textContent!.trim());
			for (const el of document.body.querySelectorAll('[aria-label], [placeholder]')) seen.add(el.getAttribute('aria-label') ?? el.getAttribute('placeholder')!);
		}).observe(document, { childList: true, subtree: true, characterData: true });
	});
	return () => page.evaluate(() => [...(window as unknown as { seenTexts: Set<string> }).seenTexts].filter(Boolean));
}
const looksLikeAKey = (text: string) => /^[a-z][\w-]*(\.[\w-]+)+$/i.test(text) && !/^v?\d/.test(text);

for (const [language, own, file, mine, theirs] of [['es', 'Empezar a dibujar', ES, es, en], ['en', 'Start drawing', EN, en, es]] as const) {
	test(`with the words of «${language}» late, nothing is written until they are here`, async ({ app, page }) => {
		await page.addInitScript(lang => localStorage.setItem('diorame-language', lang), language);
		const texts = await watchTexts(page);
		await page.route(file, async route => { await new Promise(r => setTimeout(r, 1500)); await route.continue(); });
		await page.goto('/', { waitUntil: 'commit' });
		await expect(app.button(own)).toBeVisible();
		const seen = await texts();
		expect(seen).toContain(own);
		const ownWords = new Set(Object.values(mine)), otherWords = new Set(Object.values(theirs).filter(w => !ownWords.has(w) && w !== 'English' && w !== 'Español'));  // the switch names each language in itself
		expect(seen.filter(text => otherWords.has(text))).toEqual([]);
		expect(seen.filter(looksLikeAKey)).toEqual([]);
	});
}

test('switching language works with the network cut, there and back', async ({ app, page, context }) => {
	// The pieces load one after another, the languages first: once the next one is asked for, English is in memory.
	const next = page.waitForRequest(/\/assets\/FXPanel-[^/]+\.js$/);
	await app.open();
	await next;
	await context.setOffline(true);
	await app.button('English').click();
	await expect(app.button('Start drawing')).toBeVisible();
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await app.button('Español').click();
	await expect(app.button('Empezar a dibujar')).toBeVisible();
});

test('the last language chosen is the one that stays, though the other arrives later', async ({ app, page }) => {
	let arrive = () => {};
	const held = new Promise<void>(resolve => { arrive = resolve; });
	await page.route(EN, async route => { await held; await route.continue(); });
	const next = page.waitForRequest(/\/assets\/FXPanel-[^/]+\.js$/);
	await app.open();
	await app.button('English').click();
	await app.button('Español').click();
	arrive();
	await next;  // English has arrived
	await expect(app.button('Empezar a dibujar')).toBeVisible();
	await expect(page.locator('html')).toHaveAttribute('lang', 'es');
	expect(await page.evaluate(() => localStorage.getItem('diorame-language'))).toBe('es');
});

test('a language whose file does not arrive leaves the app in the one it had, says so, and «Reintentar» switches', async ({ app, page }) => {
	await page.route(EN, route => route.abort());
	await app.open();
	await app.button('English').click();
	await expect(page.getByText('No se pudo cargar esta parte de Diorame')).toBeVisible();
	await expect(app.button('Empezar a dibujar')).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem('diorame-language'))).toBe('es');
	await page.unroute(EN);
	await app.button('Reintentar').click();
	await expect(app.button('Start drawing')).toBeVisible();
});

test('without the words of its own language the app says it did not load, instead of a blank page', async ({ page, app }) => {
	await page.route(ES, route => route.abort());
	await page.goto('/');
	await expect(page.getByText('Diorame no se ha cargado')).toBeVisible();
	await page.unroute(ES);
	await app.button('Recargar').click();
	await expect(app.button('Empezar a dibujar')).toBeVisible();
});
