import React, { createContext, useCallback, useContext, useMemo, useReducer, useRef, ReactNode } from 'react';
import {
	Point, Shape, AppMode, ToolType, CinematicType, ExportType, BrushMode,
	PostProcessingSettings, PostProcessingEnabled, HandheldIntensity,
	TextSession, HistorySnapshot, AppState, UIState, LayerGradParams,
} from '../../types/strataTypes';

export type {
	Point, Shape, AppMode, ToolType, CinematicType, ExportType, BrushMode,
	PostProcessingSettings, PostProcessingEnabled, HandheldIntensity,
	TextSession, HistorySnapshot, AppState, LayerGradParams,
};

// --- Constants ---
import { BASE_DEPTH_STEP, MAX_LAYERS, MAX_HISTORY_STEPS } from '../../constants/layers';
export { BASE_DEPTH_STEP, MAX_LAYERS, MAX_HISTORY_STEPS }; // Moved to constants/layers.ts
export { APP_VERSION } from '../../constants/version'; // Moved to constants/version.ts

import { PALETTE_PRIMARY, PALETTE_ALTERNATIVE, GRADIENT_DEFAULTS, FIXED_PALETTE, ALTERNATIVE_PALETTE } from '../../constants/palette';
export type { PaletteColor } from '../../constants/palette';
export { PALETTE_PRIMARY, PALETTE_ALTERNATIVE, GRADIENT_DEFAULTS };

export { FIXED_PALETTE, ALTERNATIVE_PALETTE }; // Moved to constants/palette.ts

import {
	generateTaperedStroke, generateUniformStroke, generateInkStroke, generateStrokeForMode,
} from '../../utils/strokeGenerators';

export {
	generateTaperedStroke, generateUniformStroke, generateInkStroke, generateStrokeForMode,
};

// --- Actions ---

import type { Action } from '../../types/strataActions'; // Moved to types/strataActions.ts

// --- Initial State ---

import { initialState } from '../../constants/initialState';
export { initialState }; // Moved to constants/initialState.ts

import { appReducer } from '../../state/appReducer';
export { appReducer }; // Moved to state/appReducer.ts

import { onlyViewChanged } from '../../utils/uiState';

// --- Context & Provider ---

// The drawing view (zoom and pan) changes on every pointer event of a pan or a pinch, and repainting the whole
// interface for it cost more than the canvas itself. So there are two readings of the same state:
//   useStrata()      everything but the drawing view. The type leaves those two fields out: what it holds may be old.
//                    An event handler that needs the whole state, view included, asks for it with getState().
//   useStrataLive()  the whole state, a render on every change. Only for what draws the view: the canvas.
type UIContextValue = { state: UIState; dispatch: React.Dispatch<Action>; getState: () => AppState };
type LiveContextValue = { state: AppState; dispatch: React.Dispatch<Action> };

const StrataContext = createContext<UIContextValue | undefined>(undefined);
const StrataLiveContext = createContext<LiveContextValue | undefined>(undefined);

export const StrataProvider: React.FC<{ children: ReactNode; initialStateOverride?: Partial<AppState> }> = ({ children, initialStateOverride }) => {
	const merged = initialStateOverride ? { ...initialState, ...initialStateOverride } : initialState;
	const [state, dispatch] = useReducer(appReducer, merged);

	const latestRef = useRef(state);
	latestRef.current = state;
	const getState = useCallback(() => latestRef.current, []);

	const heldRef = useRef(state);
	if (heldRef.current !== state && !onlyViewChanged(heldRef.current, state)) heldRef.current = state;
	const held = heldRef.current;

	const ui = useMemo(() => ({ state: held, dispatch, getState }), [held, getState]);
	const live = useMemo(() => ({ state, dispatch }), [state]);

	return (
		<StrataContext.Provider value={ui}>
			<StrataLiveContext.Provider value={live}>
				{children}
			</StrataLiveContext.Provider>
		</StrataContext.Provider>
	);
};

export const useStrata = () => {
	const context = useContext(StrataContext);
	if (!context) {
		throw new Error('useStrata must be used within a StrataProvider');
	}
	return context;
};

export const useStrataLive = () => {
	const context = useContext(StrataLiveContext);
	if (!context) {
		throw new Error('useStrataLive must be used within a StrataProvider');
	}
	return context;
};
