export interface ShortcutItem {
	labelKey: string;
	shortcut: string;
	/**
	 * i18n key for a qualifier rendered after the key name, e.g. Space (hold).
	 * `shortcut` is written once, in English: Ctrl+S or [ are the same in every
	 * language, and localizeShortcut() translates the names that are not
	 * (Shift, Space, Click). "hold" / "tap" are prose, so they need their own key rather
	 * than being baked into the literal.
	 */
	qualifierKey?: string;
	/** Only with the new interface. */
	isNew?: true;
}
export interface ShortcutGroup { categoryKey: string; items: ShortcutItem[]; }

/**
 * Whether a global keyboard shortcut must stand down because focus belongs to
 * something that owns the key, or because the app is in a state where shortcuts
 * are blocked.
 *
 * Shared BY DESIGN between the two places that listen for keys on `window`:
 * `useKeyboardShortcuts` (in ControlsV2) and the Space pan in `StrataCanvas`.
 * They are siblings and cannot share a ref, so the Space handling had to move to
 * StrataCanvas — and the moment there are two entry points, these guards are the
 * one thing that must never drift apart. A user typing in the text session who
 * presses Space and gets a canvas pan instead of a space character is a silent
 * failure: nothing looks broken, the character just never appears.
 *
 * Only for KEYDOWN. A keyup that RELEASES state must never be guarded — see the
 * comment on the Space keyup in StrataCanvas.
 */
export function shouldIgnoreGlobalKey(
	e: Pick<KeyboardEvent, 'key'>,
	ctx: { textSessionActive: boolean; animationBlocking: boolean },
): boolean {
	// A text session owns every key while it is open.
	if (ctx.textSessionActive) return true;

	// Text entry — sliders (type="range") are excluded intentionally, so the tool
	// shortcuts keep working while a slider has focus.
	const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
	const isTextEntry = activeEl && (
		activeEl.tagName === 'TEXTAREA' ||
		(activeEl instanceof HTMLInputElement && activeEl.type !== 'range')
	);
	if (isTextEntry) return true;

	// Space and Enter ARE how the browser presses a focused button, link or option.
	// Scoped to those two keys on purpose: letters and Cmd-combos do not activate
	// controls, and blocking them would break Cmd+Z for anyone who just clicked a UI
	// button.
	const isActivationKey = e.key === ' ' || e.key === 'Enter';
	const isInteractiveControl = activeEl instanceof HTMLElement && (
		activeEl.tagName === 'BUTTON' ||
		activeEl.tagName === 'A' ||
		activeEl.getAttribute('role') === 'button' ||
		activeEl.getAttribute('role') === 'option'
	);
	if (isActivationKey && isInteractiveControl) return true;

	// Animation playback in DRAW mode blocks every shortcut.
	if (ctx.animationBlocking) return true;

	return false;
}

/**
 * Undo / redo from the keyboard. Z with Shift is redo, Z without it undoes: with Shift `e.key` is 'Z', so the
 * key is lowered (not `e.code`, which would break AZERTY / QWERTZ) and Shift is read apart. Ctrl/Cmd+Y still redoes.
 */
export function historyShortcut(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): 'UNDO' | 'REDO' | null {
	if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
	const key = e.key.toLowerCase();
	if (key === 'z') return e.shiftKey ? 'REDO' : 'UNDO';
	if (key === 'y') return 'REDO';
	return null;
}

export function hasFinePointer(): boolean {
	return typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;
}

export function isMac(): boolean {
	return typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || navigator.userAgent);
}

export function formatShortcut(s: string): string {
	if (isMac()) {
		return s
			.replace(/Ctrl\+Shift\+/g, '⇧⌘')
			.replace(/Ctrl\+/g, '⌘')
			.replace(/Cmd\+/g, '⌘')
			.replace(/Shift\+/g, '⇧')
			.replace(/Alt\+/g, '⌥')
			.replace(/Option\+/g, '⌥');
	}
	return s;
}

/** Shift, Space, Click and Enter as the app's language says them. After formatShortcut(): on Mac, Shift is already ⇧. */
export function localizeShortcut(s: string, t: (key: string) => string): string {
	return s.replace(/\bShift\b/g, t('shortcuts.key.shift')).replace(/\bSpace\b/g, t('shortcuts.key.space')).replace(/\bClick\b/g, t('shortcuts.key.click')).replace(/\bEnter\b/g, t('shortcuts.key.enter'));
}

// Values are i18n keys (resolved via t() at the WelcomeModalV2 render site).
export const SHORTCUTS_GROUPS: ShortcutGroup[] = [
	{ categoryKey: 'shortcuts.category.file', items: [
		{ labelKey: 'topbar.file.open', shortcut: 'Ctrl+O', isNew: true },
		{ labelKey: 'shortcuts.label.saveProject', shortcut: 'Ctrl+S' },
		{ labelKey: 'shortcuts.label.saveProjectAs', shortcut: 'Ctrl+Shift+S' },
		{ labelKey: 'shortcuts.label.exportSvg',   shortcut: 'Ctrl+E' },
		{ labelKey: 'shortcuts.label.exportSvgz',  shortcut: 'Ctrl+Shift+E' },
	] },
	{ categoryKey: 'shortcuts.category.edit', items: [
		{ labelKey: 'shortcuts.label.undo', shortcut: 'Ctrl+Z' },
		{ labelKey: 'shortcuts.label.redo', shortcut: 'Ctrl+Shift+Z / Ctrl+Y' },
		{ labelKey: 'shortcuts.label.copyLayer', shortcut: 'Ctrl+C' },
		{ labelKey: 'shortcuts.label.paste', shortcut: 'Ctrl+V' },
	] },
	{ categoryKey: 'shortcuts.category.view', items: [
		{ labelKey: 'shortcuts.label.darkMode',       shortcut: 'Shift+D' },
		{ labelKey: 'shortcuts.label.openShortcuts',  shortcut: 'Shift+?' },
		{ labelKey: 'shortcuts.label.turnCamera', shortcut: 'Shift', qualifierKey: 'shortcuts.qualifier.hold', isNew: true },
	] },
	{ categoryKey: 'shortcuts.category.toolsDraw', items: [
		{ labelKey: 'shortcuts.label.blob',   shortcut: 'B' },
		{ labelKey: 'shortcuts.label.brush',  shortcut: 'L' },
		{ labelKey: 'shortcuts.label.eraser', shortcut: 'E' },
		{ labelKey: 'shortcuts.label.text',   shortcut: 'T' },
		{ labelKey: 'shortcuts.label.move',   shortcut: 'M' },
		{ labelKey: 'shortcuts.label.dragSize', shortcut: 'G', qualifierKey: 'shortcuts.qualifier.hold', isNew: true },
		{ labelKey: 'shortcuts.label.pickColor', shortcut: 'Alt+Click', isNew: true },
		{ labelKey: 'shortcuts.label.endText', shortcut: 'Ctrl+Enter', isNew: true },
	] },
	{ categoryKey: 'shortcuts.category.layersDraw', items: [
		{ labelKey: 'shortcuts.label.previousLayer', shortcut: '[' },
		{ labelKey: 'shortcuts.label.nextLayer',     shortcut: ']' },
		{ labelKey: 'shortcuts.label.pickLayer',     shortcut: 'Ctrl+Click' },
		{ labelKey: 'shortcuts.label.severalLayers', shortcut: 'Shift+Click', isNew: true },
		{ labelKey: 'layers.action.solo',            shortcut: 'S', isNew: true },
		{ labelKey: 'shortcuts.label.mergeDown',     shortcut: 'Shift+M' },
	] },
	{ categoryKey: 'shortcuts.category.shapesDraw', items: [
		{ labelKey: 'shortcuts.label.perfectShape',  shortcut: 'Shift', qualifierKey: 'shortcuts.qualifier.hold' },
		{ labelKey: 'shortcuts.label.cancelShape',   shortcut: 'Esc' },
		{ labelKey: 'shortcuts.label.formatMirror',  shortcut: 'Shift / Alt', qualifierKey: 'shortcuts.qualifier.hold' },
	] },
	{ categoryKey: 'shortcuts.category.animation', items: [
		{ labelKey: 'shortcuts.label.animPlay',     shortcut: 'P' },
		{ labelKey: 'shortcuts.label.animStep',     shortcut: ', / .' },
		{ labelKey: 'shortcuts.label.animBlankFrame', shortcut: 'N' },
		{ labelKey: 'shortcuts.label.animNewFrame', shortcut: 'Shift+N' },
		{ labelKey: 'shortcuts.label.animOnion',    shortcut: 'O' },
	] },
	{ categoryKey: 'shortcuts.category.canvasDraw', items: [
		// Two rows for one key on purpose: tap-to-centre already existed and was just
		// as hidden as the new pan. Announcing only the pan would leave it undiscovered.
		{ labelKey: 'shortcuts.label.panCanvas',    shortcut: 'Space', qualifierKey: 'shortcuts.qualifier.hold' },
		{ labelKey: 'shortcuts.label.centerCanvas', shortcut: 'Space', qualifierKey: 'shortcuts.qualifier.tap' },
	] },
];
