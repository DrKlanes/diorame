// The steps of the round, one by one: how each one finds things, when what it says has been done, and what it puts away on the way out. The second
// one of a zone is already inside its panel, and points at one thing of it (inside.ts). They are done on the drawing itself, that comes back at the end.
import { setEspacioOpen } from '../../../../hooks/useEspacioOpen';
import type { Action } from '../../../../types/strataActions';
import type { AppState } from '../../../../types/strataTypes';
import { setCameraPaused } from '../../../../utils/cameraPause';
import { layerIndexOf } from '../../../../utils/layerDepth';
import { movesAlone } from '../cinema/motes';
import { showDial } from '../hand';
import { holdZone } from '../zones';
import type { StepId } from './helpStore';
import type { RoomId } from './inside';
import type { InnerId } from './ids';

type Light = Pick<AppState, 'layerGradParams' | 'currentLayerIndex'>;
type Do = (action: Action) => void;
/** What is not in the state of the drawing: the options of the layer, open; the camera, held. */
export type Apart = { tab: boolean; paused: boolean };
type Step = {
	room?: RoomId;
	/** What the ring goes around. */
	item?: (is: Light) => InnerId;
	enter?: (dispatch: Do, is: AppState) => void;
	leave?: (dispatch: Do, is: AppState) => void;
	/** From how things were when it began. */
	done: (was: AppState, is: AppState, apart: Apart) => boolean;
};

const drew = (was: AppState, is: AppState) => !is.isDrawing && is.shapes.length > was.shapes.length;
/** What is tried is drawn on the layer in front, that the round makes for it (helpStore.ts). */
const onFront = (dispatch: Do, is: AppState) => { if (is.tool !== 'blob') dispatch({ type: 'SET_TOOL', payload: 'blob' }); if (is.currentLayerIndex !== is.totalLayers - 1) dispatch({ type: 'SET_CURRENT_LAYER', payload: is.totalLayers - 1 }); };
/** With nothing drawn on it, there is no ink to change nor to light: to the layer that has the most. */
const onInk = (dispatch: Do, is: AppState) => {
	const many = new Array<number>(is.totalLayers).fill(0);
	for (const s of is.shapes) many[layerIndexOf(s.zIndex)]++;
	if (is.shapes.length && !many[is.currentLayerIndex]) dispatch({ type: 'SET_CURRENT_LAYER', payload: many.indexOf(Math.max(...many)) });
};
/** What was drawn in front goes into CINEMA as near the layer behind as «Espacio» lets it: one step ahead of everything, or as many as it was raised, it would
 *  come to fill the screen. With only one behind, in its own place, or there would be no depth to be seen. */
const offTheLens = (dispatch: Do, { totalLayers: n }: AppState) => dispatch({ type: 'SET_LAYER_POSITION', payload: { layerIndex: n - 1, position: n > 2 ? 0 : n - 1 } });
const isPlain = (is: Light) => (is.layerGradParams[is.currentLayerIndex]?.intensity ?? 0) <= .01;
/** With a camera that goes on its own, or there is no speed and no depth to be seen. */
const rolling = (dispatch: Do, is: AppState) => { if (!movesAlone(is.cinematicType, !!is.isHandheldEnabled)) dispatch({ type: 'SET_CINEMATIC_TYPE', payload: 'truck' }); };
/** The light as it was when there began to be one: turning the gradient on is not yet moving it. */
let lit: AppState['layerGradParams'][number] | null = null;
const tap = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();

export const STEP: Record<StepId, Step> = {
	blob: { enter: onFront, done: drew },
	mirror: {
		room: 'blob', item: () => 'symmetry',
		enter: (dispatch, is) => { onFront(dispatch, is); if (is.isSymmetryEnabled) dispatch({ type: 'TOGGLE_SYMMETRY' }); holdZone('tools', true); },
		leave: (dispatch, is) => { holdZone('tools', false); if (is.isSymmetryEnabled) dispatch({ type: 'TOGGLE_SYMMETRY' }); },
		done: (was, is) => is.isSymmetryEnabled && drew(was, is),
	},
	ink: { enter: onInk, done: (was, is) => is.shapes !== was.shapes && is.shapes.length === was.shapes.length && is.shapes.some((s, i) => s.color !== was.shapes[i].color) },
	shine: {
		room: 'ink', item: is => (isPlain(is) ? 'gradient' : 'light'),
		// With a gradient already on, its sign is not what it asks for, and the dial would not be there.
		enter: (_, is) => { lit = null; holdZone('palette', true); showDial(!isPlain(is)); }, leave: () => holdZone('palette', false),
		done: (_, is) => { if (isPlain(is)) return false; const now = is.layerGradParams[is.currentLayerIndex]; lit ??= now; return now.angle !== lit.angle || now.intensity !== lit.intensity; },
	},
	layers: { done: (_, __, apart) => apart.tab },
	space: { room: 'depth', item: () => 'closer', enter: () => setEspacioOpen(true), leave: () => setEspacioOpen(false), done: (was, is) => is.layerPositions !== was.layerPositions },
	modes: { enter: offTheLens, done: (_, is) => is.mode === 'cinematic' },
	cameras: { enter: () => holdZone('corner', true), leave: () => holdZone('corner', false), done: (was, is) => is.cinematicType !== was.cinematicType },
	pace: {
		room: 'cameras', item: () => 'speed',
		enter: (dispatch, is) => { rolling(dispatch, is); holdZone('corner', true); }, leave: () => { holdZone('corner', false); setCameraPaused(false); },
		done: (was, is, apart) => apart.paused || is.cinematicSpeed !== was.cinematicSpeed,
	},
	effects: { enter: () => holdZone('effects', true), leave: () => holdZone('effects', false), done: (was, is) => is.postProcessing !== was.postProcessing || is.postProcessingEnabled !== was.postProcessingEnabled },
	more: {
		room: 'effects', item: () => 'form',
		// A tap turns it on and brings its options out; already on, its three dots do.
		enter: (_, is) => { holdZone('effects', true); tap(is.postProcessingEnabled.particles ? '[data-more=particles]' : '[data-fx=particles]'); },
		leave: () => holdZone('effects', false),
		done: (was, is) => is.postProcessing.particleType !== was.postProcessing.particleType || is.postProcessing.particleSize !== was.postProcessing.particleSize,
	},
	depth: { room: 'look', item: () => 'air', enter: rolling, done: (was, is) => is.layerSpacingFactor !== was.layerSpacingFactor },
	still: { room: 'depth', item: () => 'pin', enter: (dispatch, is) => { rolling(dispatch, is); setEspacioOpen(true); }, leave: () => setEspacioOpen(false), done: (was, is) => is.locked3DLayers !== was.locked3DLayers },
};
