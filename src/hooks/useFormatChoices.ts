import { useStrata } from '../components/strata/StrataContext';
import type { FormatOrientation, FormatType } from '../types/strataTypes';
import { flatViewCamera } from '../utils/flatView';
import { fitFormat, newFormat, reshapeFormat, toFramePlane, visibleWorldRect } from '../utils/formatFrame';
import { formatGateApplies, frameViewOf, gateStage } from '../utils/formatGate';

export type FormatChoice = FormatType | 'free';

/** What the Formato menu does, for today's (viewport/FormatPill.tsx) and the new one (newui/bar/FormatSheet.tsx). */
export function useFormatChoices() {
	const { state, dispatch, getState } = useStrata();
	const format = state.format;

	// The view in the frame's plane (layer 0's): a new frame fills ~88 % of what is on screen from any layer.
	// In the 3D presets the canvas is the gate, not the screen: the view is the stage it sits in.
	const view = () => {
		const stage = formatGateApplies(state) ? gateStage() : null;
		const vw = stage ? stage.width : state.viewportSize.w;
		const vh = stage ? stage.height : state.viewportSize.h;
		const fv = frameViewOf(getState()); // in Plana, DRAW's view it keeps
		return toFramePlane(visibleWorldRect(fv.zoom, fv.pan, vw, vh),
			state.mode === 'cinematic' ? flatViewCamera(state).z : state.camera.z, state.isAnimationMode); // CINEMA: DRAW's camera
	};
	const orientation: FormatOrientation = format?.orientation ?? 'landscape';

	const choose = (choice: FormatChoice) => {
		if (choice === 'free') { if (format) dispatch({ type: 'SET_FORMAT', payload: null }); return; }
		if (format?.type === choice || choice === 'custom') return;
		dispatch({ type: 'SET_FORMAT', payload: format ? reshapeFormat(format, choice, orientation, view()) : newFormat(choice, orientation, view()) });
	};

	const orient = (o: FormatOrientation) => {
		if (format && format.type !== 'custom' && format.orientation !== o) dispatch({ type: 'SET_FORMAT', payload: reshapeFormat(format, format.type, o, view()) });
	};

	const hasOrientation = !!format && (format.type === 'A' || format.type === '16:9' || format.type === '4:3');
	const fit = () => { if (format) dispatch({ type: 'SET_FORMAT', payload: fitFormat(format, view()) }); };
	const remove = () => dispatch({ type: 'SET_FORMAT', payload: null });

	return { format, orientation, hasOrientation, choose, orient, fit, remove };
}
