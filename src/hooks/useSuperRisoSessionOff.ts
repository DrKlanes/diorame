import { useSyncExternalStore } from 'react';
import { isSuperRisoSessionOff, subscribeSuperRisoFailure } from '../components/strata/canvas/superRiso/failure';

// Super Riso switched off for the session after a failure (canvas/superRiso/failure.ts, v3.27.6): what the UI shows, not the project.
export const useSuperRisoSessionOff = (): boolean => useSyncExternalStore(subscribeSuperRisoFailure, isSuperRisoSessionOff);
