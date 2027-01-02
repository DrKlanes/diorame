// Whether the help is on, and which one: the offer of the first time or the letter that goes in its place, the round of the zones, its end, or the map of every piece. And its way in
// and out, that put the drawing aside and give it back.
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { Action } from '../../../../types/strataActions';
import type { AppState } from '../../../../types/strataTypes';
import { getCanvasWait } from '../../../../utils/canvasWait';
import { showExampleWhole } from '../../../../utils/exampleView';
import { heldDrawing, helpOpened, holdDrawing, letGo } from '../../../../utils/heldDrawing';
import { savesDone } from '../../../../utils/saveQueue';
import { isViewerOpen } from '../../../../utils/viewerOpen';
import { isPressing } from '../press';
import type { Strata } from './door';
import type { PlaceId } from './ids';
import { isUnderAWindow } from './keys';

/** The round: two steps in each zone, what it is for and what is in it, first in DRAW and then in CINEMA; between the two, a door where it can also be left.
 *  `piece`: what of the interface is there meanwhile (help.css). What each step does and when it is done, in steps.ts. */
export const STEPS = [
	{ id: 'blob', zone: 0, piece: 'tools' }, { id: 'mirror', zone: 0, piece: 'tools' },
	{ id: 'ink', zone: 1, piece: 'palette' }, { id: 'shine', zone: 1, piece: 'palette' },
	{ id: 'layers', zone: 2, piece: 'layers' }, { id: 'space', zone: 2, piece: 'layers' },
	{ id: 'modes', zone: null, piece: 'modes' },
	{ id: 'cameras', zone: 3, piece: 'corner' }, { id: 'pace', zone: 3, piece: 'corner' },
	{ id: 'effects', zone: 4, piece: 'effects' }, { id: 'more', zone: 4, piece: 'effects' },
	{ id: 'depth', zone: 5, piece: 'look' }, { id: 'still', zone: 5, piece: 'layers' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];
export const ZONES = 6, IN_DRAW = 3;
/** The first one in CINEMA. */
export const CINEMA = STEPS.findIndex(s => s.id === 'cameras');
/** `inside`: within the panel of `at`, at which one of its things (inside.ts). */
export type Help = { is: 'off' } | { is: 'offer' } | { is: 'letter' } | { is: 'tour'; step: number } | { is: 'end' } | { is: 'map'; at: PlaceId | null; inside?: number };

let now: Help = { is: 'off' };
const hears = new Set<() => void>();
export const setHelp = (to: Help) => { now = to; hears.forEach(hear => hear()); };
export const useHelp = () => useSyncExternalStore(hear => { hears.add(hear); return () => hears.delete(hear); }, () => now);

let strata: Strata | null = null;
/** How many times it has been put away: what was on its way for one of them is not for the next. */
let left = 0;

/** The drawing is put aside: from here on, what is on the canvas is the help's (utils/heldDrawing.ts). Never in the middle of a stroke, nor of a
 *  save, that has yet to tell the drawing that it is saved. */
async function putAside(by: Strata): Promise<void> {
	await savesDone();
	while (by.getState().isDrawing) await pause(100);
}
function hold(by: Strata) {
	strata = by;
	helpOpened(leaveHelp);
	holdDrawing(by.getState());
}

/** The first time. Nothing is tried yet: one can draw, and save, with it there. */
export function offer(by: Strata): boolean {
	const is = by.getState();
	if (now.is !== 'off' || is.isDrawing || is.isWelcomeModalOpen || is.isAnimationMode) return false;
	helpOpened(leaveHelp);
	setHelp({ is: 'offer' });
	return true;
}

/** Nothing on top, nor on its way in or out; nothing in the hand; and somebody in front of it. */
const isQuiet = (is: AppState) => !is.isDrawing && !is.isWelcomeModalOpen && !is.isAnimationMode && !is.isExporting && !is.textSession.isActive
	&& !isPressing() && !getCanvasWait() && !isViewerOpen() && !isUnderAWindow(null) && document.visibilityState === 'visible';

/** The letter, on the drawing one came in with (`shapes`) and once it is painted. The welcome takes a moment to go, and a save, to end: it waits for a
 *  while, and if there is no good moment in it, or something has been drawn, it is for the next time. Like the offer, it holds nothing. */
export async function bringLetter(by: Strata, shapes: AppState['shapes']): Promise<void> {
	await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
	for (let i = 0; i < 40; i++) {
		await savesDone();
		const is = by.getState();
		if (now.is !== 'off' || is.shapes !== shapes) return;
		if (isQuiet(is)) { showLetter(); return; }
		await pause(100);
	}
}
function showLetter() { helpOpened(leaveHelp); setHelp({ is: 'letter' }); }
/** Again, from the map. First the drawing comes back: with the letter there one draws on it, and not on what the help would take away. */
export function readLetter(): void { leaveHelp(); showLetter(); }

export async function openMap(by: Strata): Promise<void> {
	const from = now;
	await putAside(by);
	if (now !== from) return;
	hold(by);
	setHelp({ is: 'map', at: null });
}

/** The round, from the first step of the mode one is in. On an empty sheet the steps would have nothing to show: the example scene comes in. */
export async function openTour(by: Strata): Promise<void> {
	const from = now, time = left, scene = by.getState().shapes.length ? null : exampleScene();
	const [json] = await Promise.all([scene && Promise.race([scene, pause(PATIENCE_MS)]), putAside(by)]);
	if (now !== from || time !== left) return;
	hold(by);
	const isBlank = () => by.getState().shapes.length === 0, { mode } = by.getState();
	if (json && isBlank()) bringIn(by, json);
	if (mode !== 'cinematic') inFront(by);
	setHelp({ is: 'tour', step: mode === 'cinematic' ? CINEMA : 0 });
	// Late, it is still in time while nothing has been done.
	if (scene && !json) void scene.then(late => { if (late && time === left && now.is === 'tour' && now.step === 0 && isBlank() && !by.getState().isDrawing) { bringIn(by, late); inFront(by); } });
}

/** What is tried is seen: on a layer of its own, empty, in front of all. With no room for one more, on the front one. It goes with everything else. */
function inFront({ dispatch, getState }: Strata) {
	const top = getState().totalLayers - 1;
	// With the rest of the drawing there, as it comes back: «Solo esta capa» would leave this one on nothing.
	flushSync(() => { dispatch({ type: 'SET_LAYER_SOLO', payload: false }); dispatch({ type: 'SET_CURRENT_LAYER', payload: top }); dispatch({ type: 'ADD_LAYER' }); });
	const { currentLayerIndex, hiddenLayers } = getState();
	if (hiddenLayers.includes(currentLayerIndex)) flushSync(() => dispatch({ type: 'TOGGLE_LAYER_VISIBILITY', payload: currentLayerIndex }));
}

/** Out of it by any way: first its panels are put away, each one as it was found, and then the drawing comes back. */
export function leaveHelp(mode?: AppState['mode']): void {
	const before = heldDrawing(), by = strata;
	left++;
	flushSync(() => setHelp({ is: 'off' }));
	if (before && by) flushSync(() => by.dispatch({ type: 'HELP_RESTORE', payload: { before, mode } }));
	letGo();
}

/** How long the round waits for the example scene (ms); without it, it is done on what there is. */
const PATIENCE_MS = 4000;
const pause = (ms: number) => new Promise<null>(resolve => { setTimeout(resolve, ms, null); });
type Scene = Extract<Action, { type: 'LOAD_PROJECT' }>['payload'];
async function exampleScene(): Promise<Scene | null> {
	try {
		const answer = await fetch('/examples/diorame_onboarding.dior'), json = answer.ok ? await answer.json() : null;
		return Array.isArray(json?.shapes) ? json : null;
	} catch { return null; }
}
/** On the paper there was, and in the mode there was; no more saved than what it stands in for. */
function bringIn({ dispatch, getState }: Strata, json: Scene) {
	const { mode, isDarkMode, isDirty } = getState();
	flushSync(() => { dispatch({ type: 'LOAD_PROJECT', payload: { ...json, isDarkMode }, unsaved: isDirty }); showExampleWhole(dispatch); });
	if (mode === 'cinematic') flushSync(() => dispatch({ type: 'SET_MODE', payload: mode }));
}
