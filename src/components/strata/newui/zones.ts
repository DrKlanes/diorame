// Folded at rest, open when you come near: one law for the tools and the palette. With the mouse or a Pencil that is felt in the
// air, coming near and staying is enough; without that, the first touch opens (press.ts). And the whole interface steps aside for a stroke.
import { goingFor, type Spot } from './approach';
import { isPressing } from './press';
import { hold, release } from './springs';
import { hideTip } from './tip';

export type Zone = {
	open: boolean;
	/** `open`: the zone is wider once open, so that it does not close at its own edge. */
	inside: (x: number, y: number, open: boolean) => boolean;
	changed: (open: boolean, x?: number, y?: number) => void;
	/** Whether what the pointer is on is of the zone. */
	owns: (on: Element) => boolean;
	closing: number;
	opening: number;
	/** Leaving it does not close it: a stroke or a press somewhere else does. */
	stays: boolean;
	/** Nothing closes it but whoever keeps it. */
	kept: boolean;
	/** What of it is pressed as it is, and coming near it does not open the rest. */
	quiet?: (x: number, y: number) => boolean;
};

const CLOSE_MS = 240;
/** How long the pointer has to be over it for it to open: longer with the Pencil, whose hand comes and goes over the drawing, and
 *  longer still, and almost still, just after a stroke. */
const STAY_MS = { mouse: 0, pen: 130, drew: 380 }, JUST_DREW_MS = 2500, STILL = 12;
/** After the last stroke, for this long the interface stays aside: whoever is hatching does not see it come and go. Going for a
 *  piece of it brings it back at once; where the Pencil is not felt in the air that cannot be known, and the wait is shorter. */
const BACK_MS = { felt: 550, blind: 300 };
/** Coming back by itself, this much longer before it can be pressed: nobody has seen it yet, and a stroke that starts just then is
 *  still a stroke. From there on, what is seen is pressed, never painted through. */
const DEAF_MS = 60;

const zones = new Set<Zone>();
const away = new Set<(away: boolean) => void>();
let isAway = false, drewAt = -Infinity, restX = 0, restY = 0;
/** Where the last stroke began and ended, the pointer in the air after it, and whether the one that drew is felt in the air. */
let ends: Spot[] = [], air: Spot | null = null, isPenFelt = false, drewWith = 'mouse';
const spot = (e: PointerEvent): Spot => ({ x: e.clientX, y: e.clientY, at: performance.now() });

/** Whatever can lie over a zone: the pieces of the interface, and the boxes and windows that come out over them. */
const OVER = '.nu-piece, .nu-layers, .nu-tools, .nu-palette, .nu-dial, .nu-every, .nu-effects, .nu-fx-options, .nu-print, .nu-text, .nu-help-card, [data-box], [data-bar], [role=dialog], [role=alertdialog], [aria-modal=true], [data-sonner-toast]';
/** Where a zone is, is a matter of numbers, and it goes further than what is seen of it; but what lies on top covers it. */
const isAt = (zone: Zone, e: PointerEvent, open: boolean) => {
	if (!zone.inside(e.clientX, e.clientY, open)) return false;
	const over = e.target instanceof Element ? e.target.closest(OVER) : null;
	return !over || zone.owns(over);
};

/** The ones with panels have a name, for the help to open them (help/inside.ts). */
export type ZoneName = 'palette' | 'tools' | 'corner' | 'effects';
const named = new Map<ZoneName, Zone>();
/** `own`: its elements, a selector or the one it all is in. */
export function addZone(own: string | Element, inside: Zone['inside'], changed: Zone['changed'], name?: ZoneName): Zone {
	const owns = (on: Element) => (typeof own === 'string' ? !!on.closest(own) : own.contains(on));
	const zone: Zone = { open: false, inside, changed, owns, closing: 0, opening: 0, stays: false, kept: false };
	zones.add(zone);
	if (name) named.set(name, zone);
	return zone;
}
/** Open, and nothing closes it until it is let go. */
export function holdZone(name: ZoneName, on: boolean) {
	const zone = named.get(name);
	if (!zone) return;
	zone.kept = on;
	if (on) openZone(zone); else closeZone(zone);
}
export function removeZone(zone: Zone) { still(zone); zones.delete(zone); }
function still(zone: Zone) { clearTimeout(zone.closing); clearTimeout(zone.opening); zone.closing = zone.opening = 0; }

export function openZone(zone: Zone, x?: number, y?: number) {
	still(zone);
	if (!zone.open) { zone.open = true; zone.changed(true, x, y); }
}
export function closeZone(zone: Zone) {
	if (zone.kept) return;
	still(zone);
	zone.stays = false;
	if (zone.open) { zone.open = false; zone.changed(false); }
}
const closeAll = () => zones.forEach(closeZone);

/** What has to change shape when the interface steps aside. Returns how to stop hearing. */
export function onAway(hear: (away: boolean) => void): () => void { away.add(hear); return () => { away.delete(hear); }; }
export const steppedAside = () => isAway;

export function watchZones(): () => void {
	const near = (e: PointerEvent) => {
		if (e.pointerType === 'touch' || e.buttons || isPressing()) return;
		if (e.pointerType === 'pen') isPenFelt = true;
		if (isAway) {
			// The stroke is over (back) and the hand comes for something: out at once, and already listening.
			const now = spot(e), before = air;
			air = now;
			if (!back || ![...zones].some(zone => goingFor((x, y) => zone.inside(x, y, false), now, before, ends))) return;
			comeBack(true);
			drewAt = -Infinity;
		}
		const drew = performance.now() - drewAt < JUST_DREW_MS, passing = drew && Math.hypot(e.clientX - restX, e.clientY - restY) > STILL;
		if (passing || !drew) { restX = e.clientX; restY = e.clientY; }
		for (const zone of zones) {
			if (passing && !zone.open) still(zone);
			if (!isAt(zone, e, zone.open)) {
				if (!zone.open) still(zone);
				else if (!zone.closing && !zone.stays) zone.closing = window.setTimeout(closeZone, CLOSE_MS, zone);
			} else if (zone.open || zone.quiet?.(e.clientX, e.clientY)) still(zone);
			else if (!zone.opening) {
				const wait = drew ? STAY_MS.drew : e.pointerType === 'mouse' ? STAY_MS.mouse : STAY_MS.pen;
				if (wait) zone.opening = window.setTimeout(openZone, wait, zone, e.clientX, e.clientY);
				else openZone(zone, e.clientX, e.clientY);
			}
		}
	};
	const outside = (e: PointerEvent) => {
		// A second contact during a stroke is not where it began.
		if (e.isPrimary && !(isAway && !back)) { ends = [spot(e)]; drewWith = e.pointerType; }
		// Afterwards: a contact that may be a stroke does not wait for the options to be put away. The mouse has only to leave.
		for (const zone of zones) if (!zone.open) still(zone); else if ((zone.stays || e.pointerType !== 'mouse') && !isAt(zone, e, true)) window.setTimeout(closeZone, 0, zone);
	};
	// The mouse leaving the window. A finger or a Pencil «leaves» every time it lifts: there the zone waits for a touch elsewhere.
	const left = (e: PointerEvent) => {
		if (e.pointerType === 'touch' || isPressing()) return;
		for (const zone of zones) if (!zone.open) still(zone); else if (e.pointerType === 'mouse' && !zone.stays) closeZone(zone);
	};
	const lifted = (e: PointerEvent) => { if (e.isPrimary && e.pointerType === drewWith) { ends[1] = spot(e); air = null; } };
	window.addEventListener('pointerup', lifted, { capture: true, passive: true });
	window.addEventListener('pointermove', near, { passive: true });
	window.addEventListener('pointerdown', outside, { capture: true, passive: true });
	document.documentElement.addEventListener('pointerleave', left);
	return () => {
		window.removeEventListener('pointerup', lifted, { capture: true });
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
	back = 0;
	clearTimeout(listening);
	hideTip();
	mark('nuDeaf', true);
	if (isAway) return;
	isAway = true;
	zones.forEach(still);
	hold();
	mark('nuAway', true);
	away.forEach(hear => hear(true));
	window.setTimeout(closeAll, 0);
}

export function comeBack(now = false) {
	clearTimeout(back);
	back = 0;
	clearTimeout(listening);
	if (isAway) drewAt = performance.now();
	const appear = () => {
		if (!isAway) return;
		isAway = false;
		release();
		away.forEach(hear => hear(false));
		mark('nuAway', false);
	};
	if (now) { appear(); mark('nuDeaf', false); return; }
	const wait = drewWith === 'mouse' || (drewWith === 'pen' && isPenFelt) ? BACK_MS.felt : BACK_MS.blind;
	back = window.setTimeout(appear, wait);
	listening = window.setTimeout(mark, wait + DEAF_MS, 'nuDeaf', false);
}
