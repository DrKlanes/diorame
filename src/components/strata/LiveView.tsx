import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { setCameraPaused, useCameraPaused } from '../../utils/cameraPause';
import { orbitTake } from './canvas/orbitTake';
import { StrataLiveContext, useStrataLive } from './StrataContext';

/**
 * What the canvas inside reads as the state. With CINEMA's camera paused, a copy with the camera still: speed 0 and no handheld.
 * Otherwise, the very same value. The state itself never knows, so saving, the autosave and undo do not either. A video and a take
 * are the camera's movement: they always get the real one.
 */
export function LiveView({ children }: { children: ReactNode }) {
	const live = useStrataLive();
	const isPaused = useCameraPaused();
	const isRecording = useSyncExternalStore(orbitTake.subscribe, () => orbitTake.getStatus().recording);
	const { mode, cinematicType, exportRequest } = live.state;

	// The pause is of this camera: another one, a take, or leaving CINEMA (as opening a drawing does) sets it going.
	useEffect(() => () => setCameraPaused(false), [mode, cinematicType, isRecording]);

	const isStill = isPaused && mode === 'cinematic' && !isRecording && exportRequest !== 'video' && exportRequest !== 'mp4';
	const value = useMemo(() => (isStill ? { ...live, state: { ...live.state, cinematicSpeed: 0, isHandheldEnabled: false } } : live), [live, isStill]);
	return <StrataLiveContext.Provider value={value}>{children}</StrataLiveContext.Provider>;
}
