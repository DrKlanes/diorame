// The new DRAW interface (components/strata/newui/), on trial: off unless this browser turned it on. `?interfaz=nueva` turns it
// on and is remembered, `?interfaz=actual` turns it off. Read once, when the page starts: with it off nothing of it is
// downloaded and the app is today's.
const KEY = 'diorame-interfaz';

function isOn(): boolean {
	if (typeof window === 'undefined') return false;
	const asked = new URLSearchParams(window.location.search).get('interfaz');
	try {
		if (asked === 'nueva') window.localStorage.setItem(KEY, 'nueva');
		else if (asked === 'actual') window.localStorage.removeItem(KEY);
		return window.localStorage.getItem(KEY) === 'nueva';
	} catch (_) { return asked === 'nueva'; }   // not remembered this time
}

export const NEW_INTERFACE = isOn();

/** An address of ours to hand to somebody else: the switch is of this browser and does not go in it. */
export function withoutSwitch(address: string): string {
	const url = new URL(address);
	if (!url.searchParams.has('interfaz')) return address;
	url.searchParams.delete('interfaz');
	return url.href;
}
