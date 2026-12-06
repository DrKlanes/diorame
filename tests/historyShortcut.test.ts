// Undo / redo from the keyboard (v3.27.3): Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z and Ctrl/Cmd+Y redo; inside a text field the
// global handler stands down (shouldIgnoreGlobalKey), so the browser's own undo / redo runs.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { historyShortcut, shouldIgnoreGlobalKey } from '../src/utils/keyboardShortcuts';

const key = (k: string, mods: Partial<Record<'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey', boolean>> = {}) =>
	({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });

describe('historyShortcut', () => {
	it('Ctrl+Z undoes (and Meta+Z)', () => {
		expect(historyShortcut(key('z', { ctrlKey: true }))).toBe('UNDO');
		expect(historyShortcut(key('z', { metaKey: true }))).toBe('UNDO');
	});
	it('Ctrl+Shift+Z redoes and does NOT undo (e.key is "Z" with Shift)', () => {
		expect(historyShortcut(key('Z', { ctrlKey: true, shiftKey: true }))).toBe('REDO');
		expect(historyShortcut(key('Z', { metaKey: true, shiftKey: true }))).toBe('REDO');
		expect(historyShortcut(key('z', { ctrlKey: true, shiftKey: true }))).toBe('REDO');
	});
	it('Ctrl+Y and Meta+Y still redo', () => {
		expect(historyShortcut(key('y', { ctrlKey: true }))).toBe('REDO');
		expect(historyShortcut(key('Y', { metaKey: true }))).toBe('REDO');
	});
	it('needs Ctrl or Meta; Alt and other keys are not history', () => {
		expect(historyShortcut(key('z'))).toBeNull();
		expect(historyShortcut(key('Z', { shiftKey: true }))).toBeNull();
		expect(historyShortcut(key('y'))).toBeNull();
		expect(historyShortcut(key('z', { ctrlKey: true, altKey: true }))).toBeNull();
		expect(historyShortcut(key('s', { ctrlKey: true }))).toBeNull();
	});
});

describe('inside a text field', () => {
	afterEach(() => { vi.unstubAllGlobals(); });
	it('the global handler stands down for Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y in an input and a textarea', () => {
		class FakeInput { tagName = 'INPUT'; type = 'text'; }
		vi.stubGlobal('HTMLInputElement', FakeInput);
		vi.stubGlobal('HTMLElement', class {});
		const ctx = { textSessionActive: false, animationBlocking: false };
		for (const active of [new FakeInput(), { tagName: 'TEXTAREA' }]) {
			vi.stubGlobal('document', { activeElement: active });
			for (const e of [key('z', { ctrlKey: true }), key('Z', { ctrlKey: true, shiftKey: true }), key('y', { ctrlKey: true })]) {
				expect(shouldIgnoreGlobalKey(e as KeyboardEvent, ctx)).toBe(true);
			}
		}
	});
	it('with focus on a plain control the shortcut is still handled', () => {
		vi.stubGlobal('HTMLInputElement', class {});
		vi.stubGlobal('HTMLElement', class {});
		vi.stubGlobal('document', { activeElement: { tagName: 'DIV' } });
		expect(shouldIgnoreGlobalKey(key('Z', { ctrlKey: true, shiftKey: true }) as KeyboardEvent, { textSessionActive: false, animationBlocking: false })).toBe(false);
	});
});
