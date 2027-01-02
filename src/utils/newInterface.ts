// Which interface this browser gets: the new one (components/strata/newui/), or the one before it with `?interfaz=actual`, which is
// remembered until `?interfaz=nueva` undoes it. That way back is a safety net and is told nowhere. Read once, when the page starts.
// In the comments of the code, «today's» interface is the one before.
// dior-render.js, which runs in somebody else's page, is built without it (vite.dior-render.config.ts).
const KEY = 'diorame-interfaz';

function isOn(): boolean {
	if (typeof window === 'undefined') return false;
	const asked = new URLSearchParams(window.location.search).get('interfaz');
	try {
		if (asked === 'nueva' || asked === 'actual') window.localStorage.setItem(KEY, asked);
		return window.localStorage.getItem(KEY) !== 'actual';
	} catch (_) { return asked !== 'actual'; }   // not remembered this time
}

export const NEW_INTERFACE = isOn();

/** An address of ours to hand to somebody else: the switch is of this browser and does not go in it. */
export function withoutSwitch(address: string): string {
	const url = new URL(address);
	if (!url.searchParams.has('interfaz')) return address;
	url.searchParams.delete('interfaz');
	return url.href;
}
