// Folded at rest, open when you come near: one law for the tools and the palette. With the mouse or a Pencil that is felt in the
// air, coming near is enough; without that, the first touch opens (press.ts). And the whole interface steps aside for a stroke.
import { isPressing } from './press';
import { hold, release } from './springs';
import { hideTip } from './tip';

export type Zone = {
	open: boolean;
	/** `open`: the zone is wider once open, so that it does not close at its own edge. */
	inside: (x: number, y: number, open: boolean) => boolean;
	changed: (open: boolean, x?: number, y?: number) => void;
	closing: number;
};

const CLOSE_MS = 240;
/** After the last stroke, for this long the interface stays aside: whoever is hatching does not see it come and go. */
export const BACK_MS = 550;
/** And once back, this much longer before it can be pressed: a stroke that starts just then is still a stroke. */
export const DEAF_MS = 250;

const zones = new Set<Zone>();
const away = new Set<(away: boolean) => void>();
let isAway = false;

export function addZone(inside: Zone['inside'], changed: Zone['changed']): Zone {
	const zone: Zone = { open: false, inside, changed, closing: 0 };
	zones.add(zone);
	return zone;
}
export function removeZone(zone: Zone) { clearTimeout(zone.closing); zones.delete(zone); }

export function openZone(zone: Zone, x?: number, y?: number) {
	clearTimeout(zone.closing);
	zone.closing = 0;
	if (!zone.open) { zone.open = true; zone.changed(true, x, y); }
}
export function closeZone(zone: Zone) {
	clearTimeout(zone.closing);
	zone.closing = 0;
	if (zone.open) { zone.open = false; zone.changed(false); }
}
const closeAll = () => zones.forEach(closeZone);

/** What has to change shape when the interface steps aside. Returns how to stop hearing. */
export function onAway(hear: (away: boolean) => void): () => void { away.add(hear); return () => { away.delete(hear); }; }
export const steppedAside = () => isAway;

export function watchZones(): () => void {
	const near = (e: PointerEvent) => {
		if (e.pointerType === 'touch' || e.buttons || isAway || isPressing()) return;
		for (const zone of zones) {
			if (zone.inside(e.clientX, e.clientY, zone.open)) openZone(zone, e.clientX, e.clientY);
			else if (zone.open && !zone.closing) zone.closing = window.setTimeout(closeZone, CLOSE_MS, zone);
		}
	};
	const outside = (e: PointerEvent) => {
		if (e.pointerType === 'mouse') return;
		// Afterwards: a contact that may be a stroke does not wait for the options to be put away.
		for (const zone of zones) if (zone.open && !zone.inside(e.clientX, e.clientY, true)) window.setTimeout(closeZone, 0, zone);
	};
	// The mouse leaving the window. A finger or a Pencil «leaves» every time it lifts: there the zone waits for a touch elsewhere.
	const left = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !isPressing()) closeAll(); };
	window.addEventListener('pointermove', near, { passive: true });
	window.addEventListener('pointerdown', outside, { capture: true, passive: true });
	document.documentElement.addEventListener('pointerleave', left);
	return () => {
		window.removeEventListener('pointermove', near);
		window.removeEventListener('pointerdown', outside, { capture: true });
		document.documentElement.removeEventListener('pointerleave', left);
	};
}

let back = 0, listening = 0;
const mark = (name: 'nuAway' | 'nuDeaf', on: boolean) => { if (on) document.documentElement.dataset[name] = ''; else delete document.documentElement.dataset[name]; };

/** A stroke starts: everything goes with one CSS transition and nothing else runs until it is back (springs.ts). */
export function stepAside() {
	clearTimeout(back);
	clearTimeout(listening);
	hideTip();
	mark('nuDeaf', true);
	if (isAway) return;
	isAway = true;
	hold();
	mark('nuAway', true);
	away.forEach(hear => hear(true));
	window.setTimeout(closeAll, 0);
}

export function comeBack(now = false) {
	clearTimeout(back);
	clearTimeout(listening);
	const appear = () => {
		if (!isAway) return;
		isAway = false;
		release();
		away.forEach(hear => hear(false));
		mark('nuAway', false);
	};
	if (now) { appear(); mark('nuDeaf', false); return; }
	back = window.setTimeout(appear, BACK_MS);
	listening = window.setTimeout(mark, BACK_MS + DEAF_MS, 'nuDeaf', false);
}
