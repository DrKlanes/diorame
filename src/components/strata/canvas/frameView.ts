// Where the frame looks from and which layers it paints.
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import type { AppState } from '../../../types/strataTypes';
import { isFlatView } from '../../../utils/flatView';
import { formatGateShift } from '../../../utils/formatGate';
import type { RenderContext } from './renderContext';

/** The pan of the view in screen pixels, before renderScale. `pSize`: the pixel-art cell to snap it to, or null. */
export function frameViewPan(state: AppState, accumulatedTime: number, pSize: number | null): { x: number; y: number } {
	let viewPan = (state.mode === 'drawing' || isFlatView(state)) ? state.drawingPan : { x: 0, y: 0 };

	if (!viewPan) viewPan = { x: 0, y: 0 };

	if (state.mode === 'cinematic' && state.cinematicType === 'arc') {
		// Extremely subtle sway for Arc shot
		// Reduced amplitude (50 -> 15) and speed (0.3 -> 0.2) to avoid distracting from the focused layer
		viewPan = { x: Math.sin(accumulatedTime * 0.2) * 15, y: 0 };
	}

	// Formato in the 3D presets (utils/formatGate.ts): the canvas is the frame wherever it sits on the stage; this
	// keeps the scene where the full view would put it. null without a frame, in DRAW and in the flat view.
	const gateShift = formatGateShift(state);
	if (gateShift) viewPan = { x: viewPan.x + gateShift.x, y: viewPan.y + gateShift.y };

	if (pSize !== null) {
		viewPan = {
			x: Math.round(viewPan.x / pSize) * pSize,
			y: Math.round(viewPan.y / pSize) * pSize
		};
	}

	return viewPan;
}

/** The layers of the frame, back to front, by Z. */
export function frameLayers(rc: RenderContext, activeZ: number): number[] {
	const state = rc.state;
	let renderZs = rc.sortedZs;
	// Inject current active Z if drawing and not yet in list
	if (rc.isDrawing && rc.currentPoints.length > 0 && !rc.shapesByZ.has(activeZ)) {
		renderZs = [...renderZs, activeZ].sort((a, b) => b - a);
	}

	// «Solo esta capa»: on the live canvas and nowhere else. An export, a thumbnail or a copy is the whole drawing.
	if (state.isLayerSolo && !rc.skipCinematicOverlays) renderZs = renderZs.filter(z => z === activeZ);

	// Animation override: use the explicit z list when provided
	if (rc.renderZsOverride) {
		renderZs = rc.renderZsOverride;
	}

	// In animation mode: show the current frame layer + any pinned layers (locked3D)
	// as persistent background/overlay. Pinned layers are excluded from getAnimationFrames
	// (not frames of the flipbook) but always rendered in every frame, at their natural
	// stack position. Does not affect hiddenLayers (user-managed visibility state).
	// In CINEMA + anim + zero-Z OFF: real depth for frame, pinned layers fixed (isLocked3D).
	// In CINEMA + anim + zero-Z ON: single frame + pinned layers, all flattened.
	if (state.isAnimationMode) {
		const frameZ = state.currentLayerIndex * -BASE_DEPTH_STEP;
		const pinnedSet = new Set(state.locked3DLayers.map(i => i * -BASE_DEPTH_STEP));
		renderZs = renderZs.filter(z => z === frameZ || pinnedSet.has(z));
	}

	return renderZs;
}
