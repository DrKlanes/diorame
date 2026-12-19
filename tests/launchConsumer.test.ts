// .dior launched by the OS into the window already open (v3.27.1, launch_handler «focus-existing»): one consumer for
// the life of the app, the last launch wins, one file opens, several are shown, and «Cambios sin guardar» never stacks.
import { describe, it, expect, beforeEach } from 'vitest';
import { createLaunchHub, createReplayGuard, type LaunchQueue, type LaunchParams, type LaunchTarget } from '../src/utils/launchConsumer';
import type { ProjectFileHandle } from '../src/utils/projectFile';
import { SHARED_DIOR } from '../src/utils/sharedDior';
import { askBeforeOpening, dropPendingOpen, getOpenPrompt, setAfterSave, takeAfterSave } from '../src/hooks/useOpenPrompt';
import { isGalleryOpen, setGalleryOpen, showLaunchedFiles, getOpenedFiles } from '../src/hooks/useGalleryOpen';

const handle = (name: string, read?: Promise<unknown>): ProjectFileHandle => ({
	name,
	getFile: () => (read ?? Promise.resolve()).then(() => ({ name }) as File),
	createWritable: () => Promise.reject(new Error('unused')),
});

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function setup() {
	const consumers: ((p: LaunchParams) => void)[] = [];
	const queue: LaunchQueue = { setConsumer: cb => { consumers.push(cb); } };
	const log: string[] = [];
	const current: (() => boolean)[] = [];
	const target: LaunchTarget = {
		one: (l, isCurrent) => { log.push(`one:${l.file.name}`); current.push(isCurrent); },
		many: ls => { log.push(`many:${ls.map(l => `${l.file.name}/${l.handle.name}`).join(',')}`); },
	};
	return { hub: createLaunchHub(() => queue), consumers, log, current, target };
}

describe('launch consumer', () => {
	it('is set once, and serves every launch after it, also across a new subscriber', async () => {
		const { hub, consumers, log, target } = setup();
		const off = hub.subscribe(target);
		off();
		hub.subscribe(target);
		expect(consumers).toHaveLength(1);
		for (const name of ['a.dior', 'b.dior', 'c.dior']) { consumers[0]({ files: [handle(name)] }); await flush(); }
		expect(log).toEqual(['one:a.dior', 'one:b.dior', 'one:c.dior']);
	});

	it('a share that reaches the open window without its file is announced; the app\'s icon is not', async () => {
		const { hub, consumers, log, target } = setup();
		let lost = 0;
		hub.subscribe({ ...target, shareLost: () => { lost++; } });
		consumers[0]({ targetURL: 'https://diorame.test/' });
		consumers[0]({ targetURL: 'https://diorame.test/?ver=1' });
		consumers[0]({ targetURL: 'no es una dirección' });
		consumers[0]({});
		expect(lost).toBe(0);
		consumers[0]({ targetURL: 'https://diorame.test' + SHARED_DIOR.action });
		consumers[0]({ files: [], targetURL: 'https://diorame.test' + SHARED_DIOR.action });
		expect(lost).toBe(2);
		// With its file (a file handler's launch at that address) it opens: nothing was lost.
		consumers[0]({ files: [handle('a.dior')], targetURL: 'https://diorame.test' + SHARED_DIOR.action }); await flush();
		expect(lost).toBe(2);
		expect(log).toEqual(['one:a.dior']);
	});

	it('a viewer link handed to the open window reaches it whole, room included; a share does not count as one (v3.31.60)', () => {
		const { hub, consumers, target } = setup(), links: string[] = [];
		hub.subscribe({ ...target, viewer: l => { links.push(l.search + l.hash); }, shareLost: () => { links.push('lost'); } });
		for (const at of ['/?ver&conexion=recibir#r-abc', '/?ver=nazgul', '/', SHARED_DIOR.action]) consumers[0]({ targetURL: 'https://diorame.test' + at });
		expect(links).toEqual(['?ver&conexion=recibir#r-abc', '?ver=nazgul', 'lost']);
	});

	it('a viewer link that arrives with nobody there waits for the next one, once, and only the last (v3.31.60)', () => {
		const { hub, consumers, target } = setup(), links: string[] = [];
		const withLinks: LaunchTarget = { ...target, viewer: l => { links.push(l.search); } };
		hub.subscribe(withLinks)();
		consumers[0]({ targetURL: 'https://diorame.test/?ver=1' });
		consumers[0]({ targetURL: 'https://diorame.test/?ver=nazgul' });
		expect(links).toEqual([]);
		hub.subscribe(withLinks)();
		hub.subscribe(withLinks);
		expect(links).toEqual(['?ver=nazgul']);
	});

	it('reloading the page does not open the last link again; pressing it again does (v3.31.60)', () => {
		const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
		const A = 'https://diorame.test/?ver&conexion=recibir#r-a', B = 'https://diorame.test/?ver=nazgul';
		const page = (reloaded: boolean, launches: string[]) => {
			const { target } = setup(), links: string[] = [];
			const hub = createLaunchHub(() => undefined, createReplayGuard(reloaded, store));
			hub.subscribe({ ...target, viewer: l => { links.push(l.href); } });
			launches.forEach(targetURL => { void hub.receive({ targetURL }); });
			return links;
		};
		expect(page(false, [A, A])).toEqual([A, A]);
		expect(page(true, [A, A])).toEqual([A]);
		expect(page(true, [B])).toEqual([B]);
		expect(page(false, [B])).toEqual([B]);
	});

	it('several files in one launch are shown with their handles, none opened', async () => {
		const { hub, log, target } = setup();
		hub.subscribe(target);
		await hub.receive({ files: [handle('a.dior'), handle('b.dior')] });
		expect(log).toEqual(['many:a.dior/a.dior,b.dior/b.dior']);
	});

	it('a launch without files (the app icon) does nothing and cancels nothing', async () => {
		const { hub, log, current, target } = setup();
		hub.subscribe(target);
		await hub.receive({ files: [handle('a.dior')] });
		await hub.receive({ files: [] });
		await hub.receive({});
		expect(log).toEqual(['one:a.dior']);
		expect(current[0]()).toBe(true);
	});

	it('the last launch wins over an earlier one still being read', async () => {
		const { hub, log, target } = setup();
		hub.subscribe(target);
		let finish = () => {};
		const slow = hub.receive({ files: [handle('slow.dior', new Promise<void>(r => { finish = r; }))] });
		await hub.receive({ files: [handle('fast.dior')] });
		finish();
		await slow;
		expect(log).toEqual(['one:fast.dior']);
	});

	it('a file already handed to the loader stops being current when a newer launch arrives', async () => {
		const { hub, current, target } = setup();
		hub.subscribe(target);
		await hub.receive({ files: [handle('a.dior')] });
		await hub.receive({ files: [handle('b.dior'), handle('c.dior')] });
		expect(current[0]()).toBe(false);
	});

	it('with nobody subscribed, only the last launch waits', async () => {
		const { hub, log, target } = setup();
		hub.subscribe(target)();
		await hub.receive({ files: [handle('a.dior')] });
		await hub.receive({ files: [handle('b.dior')] });
		hub.subscribe(target);
		await flush();
		expect(log).toEqual(['one:b.dior']);
	});

	it('an unreadable file is left out: of two, the readable one opens', async () => {
		const { hub, log, target } = setup();
		hub.subscribe(target);
		const broken = { ...handle('gone.dior'), getFile: () => Promise.reject(new Error('gone')) };
		await hub.receive({ files: [broken, handle('b.dior')] });
		expect(log).toEqual(['one:b.dior']);
	});

	it('does nothing where there is no launchQueue', () => {
		const hub = createLaunchHub(() => undefined);
		expect(() => hub.subscribe(setup().target)()).not.toThrow();
	});
});

describe('a launch with «Cambios sin guardar» on the way', () => {
	beforeEach(() => dropPendingOpen());

	it('dialog open: the newer file takes the place of the older one', () => {
		const ran: string[] = [];
		askBeforeOpening(() => ran.push('a'));
		askBeforeOpening(() => ran.push('b'));
		getOpenPrompt()?.apply();
		expect(ran).toEqual(['b']);
	});

	it('«Save first» under way: no second dialog, the newer file opens after the save', () => {
		const ran: string[] = [];
		setAfterSave(() => ran.push('a'));
		askBeforeOpening(() => ran.push('b'));
		expect(getOpenPrompt()).toBeNull();
		takeAfterSave()?.();
		expect(ran).toEqual(['b']);
	});

	it('several files: nothing that waited to open survives', () => {
		askBeforeOpening(() => {});
		dropPendingOpen();
		expect(getOpenPrompt()).toBeNull();
		setAfterSave(() => {});
		dropPendingOpen();
		expect(takeAfterSave()).toBeNull();
	});

	it('several files: the gallery opens with exactly those, and each launch counts', () => {
		setGalleryOpen(false);
		const before = getOpenedFiles().launch;
		const files = (names: string[]) => names.map(n => ({ file: { name: n } as File, handle: handle(n) }));
		showLaunchedFiles(files(['a.dior', 'b.dior']));
		showLaunchedFiles(files(['c.dior', 'd.dior']));
		expect(isGalleryOpen()).toBe(true);
		expect(getOpenedFiles().files.map(f => f.file.name)).toEqual(['c.dior', 'd.dior']);
		expect(getOpenedFiles().launch).toBe(before + 2);
		setGalleryOpen(false);
	});
});
