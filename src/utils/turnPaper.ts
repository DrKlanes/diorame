import { orbitTake } from '../components/strata/canvas/orbitTake';
import type { AppState } from '../types/strataTypes';

/** The new interface changes the paper from dark to light at any time but in the middle of a take or an export: it would be in it. */
export const canTurnPaper = (s: Pick<AppState, 'isExporting'>): boolean => !s.isExporting && !orbitTake.getStatus().recording;
