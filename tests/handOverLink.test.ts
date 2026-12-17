// The link handed over from «Enviar al móvil» and from the mobile gate (v3.31.52): where it goes, and what it says happened.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handOverLink } from '../src/utils/handOverLink';

const LINK = { url: 'https://diorame.dumaker.com/?ver&conexion=recibir#abc', text: 'Peek in' };
/** A page with these two, and an old `execCommand` that answers `legacy`. */
const page = ({ share, write, legacy = false }: { share?: () => Promise<void>; write?: (text: string) => Promise<void>; legacy?: boolean }) => {
	const area = { value: '', style: {}, setAttribute: () => undefined, select: () => undefined };
	const execCommand = vi.fn(() => legacy);
	vi.stubGlobal('HTMLElement', class {});
	vi.stubGlobal('navigator', { share, clipboard: write && { writeText: write } });
	vi.stubGlobal('document', { activeElement: null, createElement: () => area, execCommand, body: { appendChild: () => undefined, removeChild: () => undefined } });
	return { area, execCommand };
};
afterEach(() => vi.unstubAllGlobals());

describe('a link handed over', () => {
	it('copies the link alone, also where there is a share sheet nobody asked for', async () => {
		const share = vi.fn(async () => undefined), write = vi.fn(async () => undefined);
		page({ share, write });
		expect(await handOverLink(LINK, false)).toBe('copied');
		expect(write).toHaveBeenCalledWith(LINK.url);
		expect(share).not.toHaveBeenCalled();
	});

	it('shares it with its words where it is asked for, and copies nothing', async () => {
		const share = vi.fn(async () => undefined), write = vi.fn(async () => undefined);
		page({ share, write });
		expect(await handOverLink(LINK, true)).toBe('shared');
		expect(share).toHaveBeenCalledWith({ title: 'Diorame', ...LINK });
		expect(write).not.toHaveBeenCalled();
	});

	it('a sheet closed without choosing is not a copy; one that fails is', async () => {
		const write = vi.fn(async () => undefined);
		page({ share: () => Promise.reject(new DOMException('', 'AbortError')), write });
		expect(await handOverLink(LINK, true)).toBe('dismissed');
		expect(write).not.toHaveBeenCalled();
		page({ share: () => Promise.reject(new DOMException('', 'NotAllowedError')), write });
		expect(await handOverLink(LINK, true)).toBe('copied');
	});

	it('without a clipboard, or with one that refuses, it copies the old way and says it when not even that works', async () => {
		const old = page({ legacy: true });
		expect(await handOverLink(LINK, true)).toBe('copied');
		expect(old.area.value).toBe(LINK.url);
		page({ write: () => Promise.reject(new Error('no')), legacy: false });
		expect(await handOverLink(LINK, false)).toBe('failed');
	});
});
