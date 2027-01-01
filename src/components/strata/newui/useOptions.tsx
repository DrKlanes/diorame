// What each tool offers around its head: the same switches and actions as today's toolbar (bottombar/DrawingToolbar.tsx,
// MoveSceneButtons.tsx, drawing/ToolOptionsPanel.tsx), with the same names.
import { useEffect, useMemo, type ReactNode } from 'react';
import { useCopyLayer } from '../../../hooks/useCopyLayer';
import { useLayerInk } from '../../../hooks/useLayerInk';
import { usePasteButton } from '../../../hooks/usePasteLayer';
import { ERASER_WAYS } from '../../../constants/eraser';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { useTranslation } from '../../../i18n';
import type { BrushMode } from '../../../types/strataTypes';
import { hasInkToCopy } from '../../../utils/layerInk';
import { fitSceneAction } from '../canvas/sceneBox';
import { isStroke } from '../canvas/underOrder';
import { useStrata } from '../StrataContext';
import { Icon, type GlyphName } from './glyphs';
import type { Drag } from './press';
import { useEraserSize, useSizeOption } from './useSizeOption';

export type Option = {
	id: string; name: string; tip?: string; shortcut?: string; icon: ReactNode;
	/** A switch: whether it is on. */
	on?: boolean;
	off?: boolean;
	act?: () => void;
	/** Its name comes up when it is pressed: it goes round several, and the icon alone does not say which. */
	saysName?: boolean;
	/** A quantity: it is pulled, or moved with the arrows. */
	slider?: { drag: Drag; min: number; max: number; now: number; text: string; nudge: (dir: 1 | -1) => void; settle: () => void };
	/** It can still be changed once drawn: these go first, and a gap parts them from what is decided when drawing. */
	later?: boolean;
	/** Not in the row: outside it, beside the option with this id. */
	beside?: string;
};

const MODES: BrushMode[] = ['ink', 'cleanInk', 'tapered', 'uniform'];
const WAYS = { patch: 'erasePatch', stroke: 'eraseStroke', element: 'eraseElement' } as const;
/** The places the Eraser keeps in its arc, whatever it has now: its first button and the one beside it stay where they are in its three ways. */
export const ERASER_PLACES = 7;

export function useOptions(): Option[] {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const layerHasInk = useLayerInk(), copy = useCopyLayer(), paste = usePasteButton(), size = useSizeOption(), eraserSize = useEraserSize();
	const { tool, eraser } = state;
	const canCopy = useMemo(
		() => tool === 'move' && hasInkToCopy(state),
		// eslint-disable-next-line react-hooks/exhaustive-deps -- with an eraser on the layer it paints it: only when what would be copied changes
		[tool, state.shapes, state.currentLayerIndex, state.moveAllLayers, state.moveAllLayers && state.hiddenLayers],
	);

	const isUnder = state.isDrawInside && state.isDrawUnder;
	const layerHasLines = useMemo(() => state.shapes.some(s => s.zIndex === state.currentLayerIndex * -BASE_DEPTH_STEP && isStroke(s)), [state.shapes, state.currentLayerIndex]);
	useEffect(() => {
		if (isUnder && !layerHasLines) dispatch({ type: 'CLEAR_DRAW_MODES' });
	}, [isUnder, layerHasLines, dispatch]);

	const toggle = (id: GlyphName, key: string, on: boolean, type: 'TOGGLE_SYMMETRY' | 'TOGGLE_DRAW_INSIDE' | 'TOGGLE_DRAW_BEHIND' | 'TOGGLE_DRAW_UNDER' | 'TOGGLE_ORGANIC_MODE' | 'TOGGLE_BLOB_SMOOTHING' | 'TOGGLE_BRUSH_SMOOTHING' | 'TOGGLE_QUICKSHAPE' | 'TOGGLE_QUICKSHAPE_PERFECT', off = false): Option =>
		({ id, name: t(key), icon: <Icon name={id} />, on, off, act: () => dispatch({ type }) });

	const organic = toggle('organic', 'bottombar.draw.mod.organic', state.isOrganicMode, 'TOGGLE_ORGANIC_MODE');
	const smooth = toggle('smooth', 'bottombar.draw.mod.smooth', state.blobSmoothing, 'TOGGLE_BLOB_SMOOTHING');
	const inside = toggle('inside', 'bottombar.draw.mod.drawInside', state.isDrawInside && !isUnder, 'TOGGLE_DRAW_INSIDE', !layerHasInk);
	const behind = toggle('behind', 'bottombar.draw.mod.drawBehind', state.isDrawBehind, 'TOGGLE_DRAW_BEHIND', !layerHasInk);
	const under = toggle('under', 'bottombar.draw.mod.drawUnder', isUnder, 'TOGGLE_DRAW_UNDER', !layerHasInk || !layerHasLines);
	const symmetry = toggle('symmetry', 'bottombar.draw.mod.symmetry', state.isSymmetryEnabled, 'TOGGLE_SYMMETRY');
	const held = state.quickShapeEnabled;
	const shapes = [
		toggle('shapes', 'bottombar.draw.mod.quickShape', held, 'TOGGLE_QUICKSHAPE'),
		// Its place is always there: turning the other on moves nothing. Off with it, and it comes back as it was.
		toggle('perfect', 'bottombar.draw.mod.quickShapePerfect', held && state.quickShapePerfect, 'TOGGLE_QUICKSHAPE_PERFECT', !held),
	];

	if (tool === 'blob') return [{ ...organic, later: true }, { ...smooth, later: true }, inside, behind, under, symmetry, ...shapes];
	/** The line it is drawn with: each press, the next one. */
	const lineOf = (mode: BrushMode, change: (to: BrushMode) => void): Option => ({
		id: 'line', name: t('bottombar.draw.lineMode.title', { label: t(`bottombar.draw.lineMode.${mode}`) }), tip: t(`bottombar.draw.lineMode.${mode}`), icon: <Icon name={mode} />, saysName: true,
		act: () => change(MODES[(MODES.indexOf(mode) + 1) % MODES.length]),
	});
	if (tool === 'eraser') {
		// How it erases, and then what that way of erasing has. None can be changed once erased: no split.
		const { as, mode, smoothing } = eraser, label = t(`bottombar.draw.eraser.${as}`);
		const way: Option = {
			id: 'way', name: t('bottombar.draw.eraser.title', { label }), tip: label, icon: <Icon name={WAYS[as]} />, saysName: true,
			act: () => dispatch({ type: 'SET_ERASER', payload: { as: ERASER_WAYS[(ERASER_WAYS.indexOf(as) + 1) % ERASER_WAYS.length] } }),
		};
		if (as === 'element') return [way, symmetry];
		if (as === 'patch') return [way, symmetry, organic, smooth, ...shapes];
		return [
			way, symmetry, lineOf(mode, to => dispatch({ type: 'SET_ERASER', payload: { mode: to } })), eraserSize,
			{ ...smooth, on: smoothing[mode], act: () => dispatch({ type: 'SET_ERASER', payload: { smoothing: { ...smoothing, [mode]: !smoothing[mode] } } }) },
			...shapes,
		];
	}
	if (tool === 'brush') {
		const mode = state.brushMode ?? 'tapered', line = lineOf(mode, to => dispatch({ type: 'SET_BRUSH_MODE', payload: to }));
		const later = [line, ...size, toggle('smooth', 'bottombar.draw.mod.smooth', state.brushSmoothing[mode], 'TOGGLE_BRUSH_SMOOTHING')].map(o => ({ ...o, later: true }));
		return [...later, inside, behind, under, symmetry, ...shapes];
	}
	if (tool === 'move') {
		const fitKey = state.format ? 'bottombar.draw.move.fitToFormat' : 'bottombar.draw.move.fitToScreen';
		const options: Option[] = [
			{ id: 'allLayers', name: t('bottombar.draw.move.allLayers'), icon: <Icon name="allLayers" />, on: state.moveAllLayers, act: () => dispatch({ type: 'SET_MOVE_ALL_LAYERS', payload: !state.moveAllLayers }) },
			{ id: 'copy', name: t('bottombar.draw.move.copy'), shortcut: 'Ctrl+C', icon: <Icon name="copy" />, off: !canCopy, act: copy },
			{ id: 'paste', name: t('bottombar.draw.move.paste'), shortcut: 'Ctrl+V', icon: <Icon name="paste" />, off: !navigator.clipboard?.read, act: paste },
		];
		if (state.moveAllLayers) options.push({
			id: 'fit', name: t(fitKey), icon: <Icon name={state.format ? 'fitFrame' : 'fitScreen'} />, off: state.shapes.length === 0,
			act: () => { const action = fitSceneAction(getState()); if (action) dispatch(action); },
		});
		return options;
	}
	return [];
}
