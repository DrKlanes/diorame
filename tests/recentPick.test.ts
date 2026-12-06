// A recent with no handle (v3.27.10, iPad): the card shows its date and the Files icon, a press opens the picker with no
// toast, the picker takes several .dior, the one named like the card opens and every one chosen stays in memory, so the
// next card of a file already chosen opens straight away. Chromium desktop (its own dialog, handles) is untouched.
// useGalleryActions runs for real with React, i18n, sonner and the IndexedDB modules stood in.
import { describe, it, expect, beforeEach, vi } from 'vitest';

const toastFn = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }));
vi.mock('react', () => ({ useCallback: (f: unknown) => f, useSyncExternalStore: () => undefined }));
vi.mock('sonner@2.0.3', () => ({ toast: toastFn }));
vi.mock('../src/i18n', () => ({ useTranslation: () => ({ t: (k: string) => k, language: 'en' }) }));
vi.mock('../src/utils/galleryRecents', () => ({ removeRecent: vi.fn(), recentIdsFor: vi.fn(), renameRecents: vi.fn() }));
vi.mock('../src/utils/galleryThumbs', () => ({ thumbKey: (...a: unknown[]) => a.join(':') }));
vi.mock('../src/utils/galleryFolder', () => ({
	GalleryOpError: class extends Error { reason = 'missing'; },
	renameEntry: vi.fn(), discardEntry: vi.fn(),
	stemOf: (n: string) => n.replace(/\.[^.]+$/, ''),
}));

import { useGalleryActions } from '../src/components/strata/gallery/useGalleryActions';
import { fromRecent, fromFile, type GalleryItem } from '../src/components/strata/gallery/galleryItems';
import { opensFromFiles, planPick, rememberedFor } from '../src/components/strata/gallery/recentPick';
import { rememberOpenedFiles, getOpenedFiles, showLaunchedFiles, setGalleryOpen } from '../src/hooks/useGalleryOpen';
import type { RecentEntry } from '../src/utils/galleryRecents';

const file = (name: string, size = 100) => new File([new Uint8Array(size)], name, { lastModified: 1 });
const recent = (name: string, size = 100, handle?: unknown): GalleryItem => fromRecent({
	id: name, name, size, lastModified: 1, lastOpened: 2, thumb: null, ...(handle ? { handle } : {}),
} as unknown as RecentEntry);

const setFsa = (on: boolean) => {
	(globalThis as { window?: unknown }).window = on ? { showSaveFilePicker: () => {}, showOpenFilePicker: () => {} } : {};
};

function setup() {
	const calls = { close: vi.fn(), load: vi.fn(), pickAgain: vi.fn(), refreshFolder: vi.fn() };
	return { calls, ...useGalleryActions(calls) };
}

beforeEach(() => {
	showLaunchedFiles([]);
	setGalleryOpen(false);
	toastFn.mockClear(); toastFn.error.mockClear();
	setFsa(false);
});

describe('the card', () => {
	it('a recent with no handle where there is no single-file dialog: Files icon and hint', () => {
		expect(opensFromFiles(recent('a.dior'))).toBe(true);
	});

	it('PC: with a handle, or with the Chromium dialog available, no mark', () => {
		expect(opensFromFiles(recent('a.dior', 100, { name: 'a.dior' }))).toBe(false);
		setFsa(true);
		expect(opensFromFiles(recent('a.dior'))).toBe(false);
	});

	it('cards that are not recents carry no mark', () => {
		expect(opensFromFiles(fromFile({ file: file('a.dior') }, 0))).toBe(false);
	});
});

describe('pressing a recent with no handle', () => {
	it('opens the picker with its name, and no toast', () => {
		const { calls, openItem } = setup();
		openItem(recent('Barco 2026.dior'));
		expect(calls.pickAgain).toHaveBeenCalledTimes(1);
		expect(calls.pickAgain).toHaveBeenCalledWith('Barco 2026.dior');
		expect(toastFn).not.toHaveBeenCalled();
		expect(calls.load).not.toHaveBeenCalled();
	});

	it('several chosen: the one named like the card opens, all are remembered', () => {
		const a = file('A.dior'), b = file('B.dior'), c = file('notas.txt');
		const plan = planPick([a, b, c], 'B.dior')!;
		expect(plan.target).toBe(b);
		expect(plan.remember).toEqual([a, b]);
	});

	it('no name matches: the first chosen opens; nothing chosen: nothing', () => {
		const a = file('A.dior'), b = file('B.dior');
		expect(planPick([a, b], 'otro.dior')!.target).toBe(a);
		expect(planPick([], 'A.dior')).toBeNull();
	});

	it('a file that is not a drawing is not remembered unless it is the one that opens', () => {
		const txt = file('foto.png'), ok = file('A.dior');
		expect(planPick([txt, ok], 'A.dior')!.remember).toEqual([ok]);
		expect(planPick([txt, ok], 'foto.png')!.remember).toEqual([txt, ok]);
	});

	it('afterwards the card of another file already chosen opens straight away, with no picker', () => {
		const a = file('A.dior', 120), b = file('B.dior', 340);
		rememberOpenedFiles(planPick([a, b], 'A.dior')!.remember);
		const { calls, openItem } = setup();
		openItem(recent('B.dior', 340));
		expect(calls.pickAgain).not.toHaveBeenCalled();
		expect(calls.close).toHaveBeenCalledTimes(1);
		expect(calls.load).toHaveBeenCalledWith(b, null);
		expect(toastFn).not.toHaveBeenCalled();
	});

	it('a file saved again under that name (another size) is asked for again', () => {
		rememberOpenedFiles([file('B.dior', 340)]);
		const { calls, openItem } = setup();
		openItem(recent('B.dior', 999));
		expect(calls.pickAgain).toHaveBeenCalledWith('B.dior');
		expect(calls.load).not.toHaveBeenCalled();
	});

	it('choosing a name again replaces the old copy in memory', () => {
		rememberOpenedFiles([file('B.dior', 1)]);
		const newer = file('B.dior', 2);
		rememberOpenedFiles([newer]);
		expect(getOpenedFiles().files.map(o => o.file)).toEqual([newer]);
		expect(rememberedFor(getOpenedFiles().files, recent('B.dior', 2))?.file).toBe(newer);
	});
});

describe('PC stays as it was', () => {
	it('a recent with a handle reads the file again and loads it with that handle, no picker', async () => {
		setFsa(true);
		const f = file('A.dior');
		const handle = { name: 'A.dior', getFile: async () => f };
		const { calls, openItem } = setup();
		openItem(recent('A.dior', 100, handle));
		await vi.waitFor(() => expect(calls.load).toHaveBeenCalledWith(f, handle));
		expect(calls.pickAgain).not.toHaveBeenCalled();
		expect(toastFn).not.toHaveBeenCalled();
	});

	it('a card of Abiertos (a File) loads it with no handle, no picker', () => {
		const f = file('A.dior');
		const { calls, openItem } = setup();
		openItem(fromFile({ file: f }, 0));
		expect(calls.load).toHaveBeenCalledWith(f, null);
		expect(calls.pickAgain).not.toHaveBeenCalled();
	});
});
