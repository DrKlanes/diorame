// A .dior dropped on the window or launched by the OS while the gallery is open (v3.27.0): the gallery closes and the
// file opens, as if chosen on a card. The drop gate (utils/fileDropGate.ts) lets it through with the gallery open, and
// still blocks it during an export or under any other dialog.
import { describe, it, expect, beforeEach } from 'vitest';
import { dropAllowed } from '../src/utils/fileDropGate';
import { setGalleryOpen, isGalleryOpen, openFromOutside } from '../src/hooks/useGalleryOpen';

describe('dropAllowed', () => {
	const base = { exporting: false, openModals: 0, welcomeOpen: false, galleryOpen: false };

	it('nothing open: allowed', () => {
		expect(dropAllowed(base)).toBe(true);
	});

	it('the welcome alone, or the gallery alone (the welcome hidden under it): allowed', () => {
		expect(dropAllowed({ ...base, openModals: 1, welcomeOpen: true })).toBe(true);
		expect(dropAllowed({ ...base, openModals: 1, galleryOpen: true })).toBe(true);
		expect(dropAllowed({ ...base, openModals: 1, galleryOpen: true, welcomeOpen: true })).toBe(true);
	});

	it('another dialog on top of them, or on its own: blocked', () => {
		expect(dropAllowed({ ...base, openModals: 1 })).toBe(false);
		expect(dropAllowed({ ...base, openModals: 2, galleryOpen: true })).toBe(false);
		expect(dropAllowed({ ...base, openModals: 2, welcomeOpen: true })).toBe(false);
	});

	it('never during an export', () => {
		expect(dropAllowed({ ...base, exporting: true })).toBe(false);
		expect(dropAllowed({ ...base, exporting: true, openModals: 1, galleryOpen: true })).toBe(false);
	});
});

describe('openFromOutside', () => {
	beforeEach(() => setGalleryOpen(false));

	it('closes the gallery, then hands the file to the loader', () => {
		setGalleryOpen(true);
		const seen: boolean[] = [];
		openFromOutside(() => seen.push(isGalleryOpen()));
		expect(seen).toEqual([false]);
		expect(isGalleryOpen()).toBe(false);
	});

	it('with the gallery closed, just loads', () => {
		let loads = 0;
		openFromOutside(() => { loads++; });
		expect(loads).toBe(1);
		expect(isGalleryOpen()).toBe(false);
	});
});
