// What the viewer gives to its controls: what there is to say and what can be done. The state lives in DioramaViewer.tsx.
import type { ReactNode, RefObject } from 'react';
import type { TiltStatus } from '../../../utils/tiltInput';
import type { ViewerFxPick } from '../../../utils/viewerFx';
import type { useTable } from '../table/useTable';
import type { ShapeKey } from './ShapeBar';

export type ErrorKey = 'viewer.error.open' | 'viewer.error.tooBig' | 'viewer.error.shared';

export type ViewerParts = {
	dark: boolean; ready: boolean; busy: boolean; receiving: boolean; error: ErrorKey | null;
	/** The controls are out: a tap puts them away. */
	shows: boolean;
	/** A drawing of the editor's: it can be sent from here. */
	sends: boolean;
	overEditor: boolean; framed: boolean; iconsOnly: boolean; phoneUpright: boolean;
	short: boolean; low: boolean;
	fx: ViewerFxPick; anyFx: boolean; fxOpen: boolean;
	focalMm: number | null; canTilt: boolean; mouseTaught: boolean; status: TiltStatus;
	shape: ShapeKey; table: ReturnType<typeof useTable>;
	/** The one that waits for a drawing sent from another device, and the stroke round «Activar movimiento». */
	receiver: ReactNode; trace: ReactNode;
	focalRange: { min: number; max: number }; canShape: boolean;
	fxRef: RefObject<HTMLButtonElement>; sendRef: RefObject<HTMLButtonElement>;
	edge: (side: 'top' | 'bottom' | 'left' | 'right') => string;
	onClose?: () => void;
	onOpen: () => void; onErrorRead: () => void; onResetFraming: () => void; onFxOpen: () => void; onFx: (key: keyof ViewerFxPick) => void;
	onDark: () => void; onRecalibrate: () => void; onMotion: () => void; onMotionOff: () => void; onFocal: (mm: number) => void;
	onShape: (key: ShapeKey) => void; onSend: (what: 'look' | 'table') => void;
};
