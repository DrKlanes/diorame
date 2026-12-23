import React, { createContext, useCallback, useContext, useMemo, useReducer, useRef, ReactNode } from 'react';
import { initialState } from '../../constants/initialState';
import { appReducer } from '../../state/appReducer';
import type { Action } from '../../types/strataActions';
import type { AppState, UIState } from '../../types/strataTypes';
import { onlyViewChanged } from '../../utils/uiState';

// Kept for tests/: everything else imports them from where they live.
export { MAX_LAYERS, MAX_HISTORY_STEPS } from '../../constants/layers';
export { appReducer, initialState };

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
