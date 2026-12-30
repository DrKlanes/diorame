import React, { createContext, useCallback, useContext, useMemo, useReducer, useRef, ReactNode } from 'react';
import { initialState } from '../../constants/initialState';
import { appReducer } from '../../state/appReducer';
import type { Action } from '../../types/strataActions';
import type { AppState, CameraState, UIState } from '../../types/strataTypes';
import { asTheLayerHasIt } from '../../utils/layerSwitches';
import { onlyViewChanged, onlyViewOrCameraChanged } from '../../utils/uiState';

// Kept for tests/: everything else imports them from where they live.
export { MAX_LAYERS, MAX_HISTORY_STEPS } from '../../constants/layers';
export { appReducer, initialState };

// The drawing view (zoom and pan) and CINEMA's camera change on every pointer event of a drag or a pinch, and repainting
// the whole interface for them cost more than the canvas itself. So there are three readings of the same state:
//   useStrata()        everything but the drawing view and the camera. The type leaves those fields out: what it holds
//                      may be old. An event handler that needs the whole state asks for it with getState().
//   useStrataCamera()  everything but the drawing view: a render on every step of the camera. Only for its own controls.
//   useStrataLive()    the whole state, a render on every change. Only for what draws the view: the canvas.
type ContextValue<S> = { state: S; dispatch: React.Dispatch<Action>; getState: () => AppState };
type LiveContextValue = { state: AppState; dispatch: React.Dispatch<Action> };

const StrataContext = createContext<ContextValue<UIState> | undefined>(undefined);
const StrataCameraContext = createContext<ContextValue<CameraState> | undefined>(undefined);
/** LiveView.tsx gives the canvas its own. */
export const StrataLiveContext = createContext<LiveContextValue | undefined>(undefined);

/** The state as it was the last time something changed that `quiet` does not cover. */
function useHeld(state: AppState, quiet: (a: AppState, b: AppState) => boolean): AppState {
	const heldRef = useRef(state);
	if (heldRef.current !== state && !quiet(heldRef.current, state)) heldRef.current = state;
	return heldRef.current;
}

export const StrataProvider: React.FC<{ children: ReactNode; initialStateOverride?: Partial<AppState> }> = ({ children, initialStateOverride }) => {
	const merged = initialStateOverride ? { ...initialState, ...initialStateOverride } : initialState;
	const [kept, dispatch] = useReducer(appReducer, merged);
	const state = useMemo(() => asTheLayerHasIt(kept), [kept]);

	const latestRef = useRef(state);
	latestRef.current = state;
	const getState = useCallback(() => latestRef.current, []);

	const held = useHeld(state, onlyViewOrCameraChanged);
	const heldCamera = useHeld(state, onlyViewChanged);

	const ui = useMemo(() => ({ state: held, dispatch, getState }), [held, getState]);
	const camera = useMemo(() => ({ state: heldCamera, dispatch, getState }), [heldCamera, getState]);
	const live = useMemo(() => ({ state, dispatch }), [state]);

	return (
		<StrataContext.Provider value={ui}>
			<StrataCameraContext.Provider value={camera}>
				<StrataLiveContext.Provider value={live}>
					{children}
				</StrataLiveContext.Provider>
			</StrataCameraContext.Provider>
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

export const useStrataCamera = () => {
	const context = useContext(StrataCameraContext);
	if (!context) {
		throw new Error('useStrataCamera must be used within a StrataProvider');
	}
	return context;
};

/** What is inside hears every step of the camera through useStrata() too. For the autosave, whose wait starts again with each one. */
export const HearsCamera: React.FC<{ children: ReactNode }> = ({ children }) => (
	<StrataContext.Provider value={useStrataCamera()}>{children}</StrataContext.Provider>
);

export const useStrataLive = () => {
	const context = useContext(StrataLiveContext);
	if (!context) {
		throw new Error('useStrataLive must be used within a StrataProvider');
	}
	return context;
};
